// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 4 Operations (Master Wave, Normalize, Classify)
// ─────────────────────────────────────────────────────────

import { normalizePeak, peakAmplitude } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { classifyPresetCategory } from '@abdsynths/shared/formats/sampler';
import { webNeuralEngine } from '../../ai/WebNeuralEngine.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import { classifyAcousticSample, extractAcousticDescriptors } from '../../dsp/AcousticIntelligence.ts';
import { promoteBufferToMasterWave } from '../../dsp/MasterWaveEnhancer.ts';
import { SpectralAnalyzer } from '../../dsp/SpectralAnalyzer.ts';
import { decodeWav, encodePcm16Wav, encodeWavPcm24 } from '../../dsp/WavDecoder.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { StagedJobWorkspace } from './types.ts';

export async function applyWorkspaceMasterWave(
  ws: StagedJobWorkspace,
  runBweStage: boolean,
  isDrumJob: boolean
): Promise<void> {
  for (const [sName, buf] of Array.from(ws.rawSamples.entries())) {
    if (sName.endsWith('.mid')) continue;
    try {
      if (runBweStage) {
        const enhanced = await bridgeClient.enhanceAudio(new Uint8Array(buf), {
          targetSampleRate: 96000,
          capabilities: ['resample-96k', 'harmonic-bwe'],
        });
        ws.rawSamples.set(
          sName,
          enhanced.buffer.slice(enhanced.byteOffset, enhanced.byteOffset + enhanced.byteLength) as ArrayBuffer
        );
      } else {
        const dec = decodeWav(buf);
        if (dec.mono && dec.mono.length > 64) {
          const promoted = await promoteBufferToMasterWave(buf, sName, 'batch-cond', {
            promotionMethod: 'dsp-enhanced',
            channelLayout: 'original',
            targetSampleRate: 96000,
            targetBitDepth: 24,
            minLoopDurationSec: isDrumJob ? 0 : 3.0,
            enableBandwidthExtension: true,
            enableDenoiseGate: false,
          });
          if (promoted.channels && promoted.channels.length > 0 && promoted.channels[0].length > 0) {
            ws.rawSamples.set(
              sName,
              encodeWavPcm24(promoted.channels, promoted.result.masterSampleRate, dec.instrument)
            );
          }
        }
      }
    } catch {
      // keep current sample
    }
  }
}

export function applyWorkspaceNormalize(
  ws: StagedJobWorkspace,
  isDrumJob: boolean,
  checklist: PipelineChecklistSelection
): void {
  if (isDrumJob && checklist.normalizeGroupRelativeForDrums !== false) {
    let maxKitPeak = 0;
    const decodedList: Array<{ name: string; dec: ReturnType<typeof decodeWav> }> = [];
    for (const [sName, buf] of ws.rawSamples.entries()) {
      if (sName.endsWith('.mid')) continue;
      try {
        const dec = decodeWav(buf);
        if (dec.mono && dec.mono.length > 0) {
          const pk = peakAmplitude(dec.mono);
          if (pk > maxKitPeak) maxKitPeak = pk;
          decodedList.push({ name: sName, dec });
        }
      } catch {
        // ignore
      }
    }
    const targetPeakLin = Math.pow(10, -1.0 / 20);
    if (maxKitPeak > 1e-5 && Math.abs(maxKitPeak - targetPeakLin) > 1e-3) {
      const gain = targetPeakLin / maxKitPeak;
      for (const item of decodedList) {
        const scaled = new Float32Array(item.dec.mono.length);
        for (let k = 0; k < scaled.length; k++) {
          scaled[k] = Math.max(-1, Math.min(1, item.dec.mono[k] * gain));
        }
        ws.rawSamples.set(item.name, encodePcm16Wav(scaled, item.dec.sampleRate, item.dec.instrument));
      }
    }
    return;
  }

  for (const [sName, buf] of Array.from(ws.rawSamples.entries())) {
    if (sName.endsWith('.mid')) continue;
    try {
      const dec = decodeWav(buf);
      if (dec.mono && dec.mono.length > 0) {
        const norm = normalizePeak(dec.mono, -1.0);
        ws.rawSamples.set(sName, encodePcm16Wav(norm, dec.sampleRate, dec.instrument));
      }
    } catch {
      // ignore
    }
  }
}

export async function applyWorkspaceClassify(
  ws: StagedJobWorkspace,
  runAiClassifier: boolean
): Promise<void> {
  const firstWav = ws.rawSamples.values().next().value;
  const nameHint = classifyPresetCategory(ws.job.name, Array.from(ws.rawSamples.keys()));
  if (firstWav) {
    try {
      const dec = decodeWav(firstWav);
      if (runAiClassifier) {
        const cls = await webNeuralEngine.classifyTimbre(dec.mono, dec.sampleRate);
        ws.job.detectedCategory = cls.category;
        ws.job.suggestedParameterSet = cls.parameterSet;
      } else if (dec.mono && dec.mono.length > 0) {
        const analyzer = new SpectralAnalyzer();
        const descriptors = extractAcousticDescriptors(dec.mono, dec.sampleRate, analyzer);
        const cls = classifyAcousticSample(descriptors, ws.job.name);
        // 'Synthesizer' is the name classifier's generic fallback (same role as 'vintage')
        const genericName = nameHint.category === 'Synthesizer' || nameHint.category === 'vintage';
        ws.job.detectedCategory = genericName ? cls.detectedCategory : nameHint.category;
        ws.job.suggestedParameterSet = genericName
          ? cls.recommendedParameterSet
          : nameHint.parameterSet;
      }
      return;
    } catch {
      // fall back to filename hint below
    }
  }
  if (!ws.job.detectedCategory || ws.job.detectedCategory === 'Auto' || ws.job.detectedCategory === 'vintage') {
    ws.job.detectedCategory = nameHint.category;
    ws.job.suggestedParameterSet = nameHint.parameterSet;
  }
}
