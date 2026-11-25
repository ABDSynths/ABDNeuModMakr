// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Job Input Ingestion & Silence Trim
// ─────────────────────────────────────────────────────────

import { detectSilenceRanges } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { snapFrameToNearestZeroCrossing } from '../../dsp/LoopEditorTools.ts';
import { createDefaultPipelineChecklistSelection } from '../../dsp/PipelineConditioningSteps.ts';
import { decodeWav, encodePcm16Wav, isSupportedAudioFileName, transcodeAnyAudioToWavBuffer } from '../../dsp/WavDecoder.ts';
import type { Zone } from '../../types.ts';
import type { BatchConfig, BatchModelCandidate } from '../types.ts';
import { sliceCandidateAudio } from './sliceCandidate.ts';
import type { StagedJobWorkspace } from './types.ts';
import { applyCoveragePolicyToZones, buildZonesFromFiles } from './zoneMapping.ts';

export function trimWorkspaceSilence(rawSamples: Map<string, ArrayBuffer>, isDrumJob: boolean): void {
  for (const [sName, ab] of Array.from(rawSamples.entries())) {
    if (sName.endsWith('.mid')) continue;
    try {
      const dec = decodeWav(ab);
      if (dec.mono && dec.mono.length > 64) {
        const silenceRanges = detectSilenceRanges(dec.mono, dec.sampleRate, {
          thresholdDb: isDrumJob ? -48 : -46,
          minSilenceMs: isDrumJob ? 25 : 60,
          hangoverMs: isDrumJob ? 40 : 30,
        });
        let startFrame = 0;
        let endFrame = dec.mono.length;
        for (const r of silenceRanges) {
          if (r.startFrame === 0) {
            const cushionFrames = isDrumJob ? Math.round(dec.sampleRate * 0.0005) : 0;
            startFrame = Math.max(0, r.endFrame - cushionFrames);
          }
          if (!isDrumJob && r.endFrame >= dec.mono.length) {
            endFrame = Math.min(endFrame, r.startFrame);
          }
        }
        if (endFrame > startFrame + 64 && (startFrame > 0 || endFrame < dec.mono.length)) {
          startFrame = snapFrameToNearestZeroCrossing(dec.mono, startFrame, 256);
          endFrame = snapFrameToNearestZeroCrossing(dec.mono, endFrame, 256);
          if (endFrame > startFrame + 64) {
            const trimmed = dec.mono.slice(startFrame, endFrame);
            rawSamples.set(sName, encodePcm16Wav(trimmed, dec.sampleRate, dec.instrument));
          }
        }
      }
    } catch {
      // ignore non-wav
    }
  }
}

export async function prepareJobInputWorkspace(
  job: BatchModelCandidate,
  config: BatchConfig,
  applyTrimSilence: boolean,
  index = 0
): Promise<StagedJobWorkspace> {
  const rawSamples = new Map<string, ArrayBuffer>();
  for (const f of job.files) {
    let buf = f.buffer;
    if (isSupportedAudioFileName(f.name)) {
      try {
        buf = await transcodeAnyAudioToWavBuffer(f.buffer, f.name);
        f.buffer = buf;
      } catch {
        // keep original if RX2
      }
    }
    rawSamples.set(f.name, buf);
  }

  const isAutoSlicer =
    job.sourceType === 'auto-slicer' ||
    job.sourceType === 'loop-rx2' ||
    config.ingestionMode === 'slicer';

  let zones: Zone[] = [];
  let midiPatternFile: { name: string; buffer: ArrayBuffer } | null = null;

  const isDrumJob =
    config.keyMappingMode === 'drum' ||
    /drum|kit|perc/i.test(job.detectedCategory || '') ||
    (isAutoSlicer && config.slicerProfile === 'drums');

  const checklist =
    config.checklistSelection ??
    createDefaultPipelineChecklistSelection({
      workingMode: 'extended',
      keyMappingMode: isDrumJob ? 'drum' : (config.keyMappingMode ?? 'chromatic'),
      hasLegacyClassicOnlySources: false,
      dspAlgorithm: config.dspAlgorithm,
      aiConfig: config.aiConfig,
    });

  const shouldExtendCoverage = Boolean(checklist.steps.coverageMidi);

  if (isAutoSlicer && job.files.length > 0) {
    const sourceFile = job.files[0];
    const sliceResult = sliceCandidateAudio(sourceFile, job, config);
    zones = sliceResult.zones;
    for (const [name, buf] of sliceResult.sliceSamples.entries()) {
      rawSamples.set(name, buf);
    }
    if (sliceResult.midiBuffer) {
      job.midiPatternBytes = sliceResult.midiBuffer;
      midiPatternFile = {
        name: `${job.slug}_groove.mid`,
        buffer: sliceResult.midiBuffer.buffer as ArrayBuffer,
      };
      rawSamples.set(midiPatternFile.name, midiPatternFile.buffer);
    }
    job.detectedSliceCount = zones.length;
    job.zoneCount = zones.length;
  } else if (job.classicZones && job.classicZones.length > 0) {
    zones = applyCoveragePolicyToZones(job, job.classicZones, shouldExtendCoverage);
  } else {
    zones = buildZonesFromFiles(job.files, shouldExtendCoverage, isDrumJob);
  }

  if (zones.length === 0) {
    throw new Error('No valid zones could be mapped from input audio files.');
  }

  if (applyTrimSilence && checklist.steps.trimSilence) {
    trimWorkspaceSilence(rawSamples, isDrumJob);
  }

  return {
    job,
    index,
    startTime: Date.now(),
    rawSamples,
    zones,
    midiPatternFile,
  };
}
