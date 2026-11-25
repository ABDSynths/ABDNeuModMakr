import { reduceNoiseWithProfile } from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import {
  computeNoiseProfile,
  dcBlock,
  detectSilenceRanges,
} from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type {
  AiAssistanceConfig,
  PipelineChecklistSelection,
  SampleProcessingFlags,
} from '../../types.ts';
import { snapFrameToNearestZeroCrossing } from '../LoopEditorTools.ts';
import { decodeWav, encodePcm16Wav } from '../WavDecoder.ts';
import { applyDynamicBandDeEsserDsp } from './deEsserDsp.ts';
import { runStep7UpsampleMasterWave, toPlainArrayBuffer } from './phase1UpsampleStep.ts';

export async function runPhase1PerSamplePass(params: {
  samples: Map<string, ArrayBuffer>;
  checklist: PipelineChecklistSelection;
  isDrum: boolean;
  skipDone: boolean;
  nowIso: string;
  bridgeOnline: boolean;
  aiConfig?: AiAssistanceConfig | null;
  ensureFlags: (name: string) => SampleProcessingFlags;
  onSampleEnhanced?: (sampleName: string, enhancedWav: ArrayBuffer) => void;
}): Promise<void> {
  const {
    samples,
    checklist,
    isDrum,
    skipDone,
    nowIso,
    bridgeOnline,
    aiConfig,
    ensureFlags,
    onSampleEnhanced,
  } = params;

  for (const [sName, initialAb] of Array.from(samples.entries())) {
    if (sName.endsWith('.mid')) continue;
    const flags = ensureFlags(sName);
    let rawAb = initialAb;

    if (checklist.steps.sourceSeparation && (!skipDone || !flags.stemSeparated)) {
      if (aiConfig?.enabled && aiConfig.separation === 'ai' && bridgeOnline) {
        try {
          const sepRes = await bridgeClient.separateStems(rawAb, {
            stems: ['instrumental'],
            filename: sName,
          });
          if (sepRes.stems?.instrumental) {
            rawAb = sepRes.stems.instrumental;
            samples.set(sName, rawAb);
            onSampleEnhanced?.(sName, rawAb);
          }
        } catch {
          // keep original buffer on bridge error
        }
      }
      flags.stemSeparated = true;
      flags.updatedAt = nowIso;
    }

    let decoded: ReturnType<typeof decodeWav>;
    try {
      decoded = decodeWav(rawAb);
    } catch {
      continue;
    }
    if (!decoded.mono || decoded.mono.length < 64) continue;

    let working: Float32Array = new Float32Array(decoded.mono);
    let sr = decoded.sampleRate;
    let modified = false;

    if (checklist.steps.trimSilence && (!skipDone || !flags.silenceTrimmed)) {
      const silenceRanges = detectSilenceRanges(working, sr, {
        thresholdDb: isDrum ? -48 : -46,
        minSilenceMs: isDrum ? 25 : 60,
        hangoverMs: isDrum ? 40 : 30,
      });
      let startFrame = 0;
      let endFrame = working.length;
      for (const r of silenceRanges) {
        if (r.startFrame === 0) {
          const cushionFrames = isDrum ? Math.round(sr * 0.0005) : 0;
          startFrame = Math.max(0, r.endFrame - cushionFrames);
        }
        if (!isDrum && r.endFrame >= working.length) {
          endFrame = Math.min(endFrame, r.startFrame);
        }
      }
      if (endFrame > startFrame + 64 && (startFrame > 0 || endFrame < working.length)) {
        startFrame = snapFrameToNearestZeroCrossing(working, startFrame, 256);
        endFrame = snapFrameToNearestZeroCrossing(working, endFrame, 256);
        if (endFrame > startFrame + 64) {
          working = working.slice(startFrame, endFrame);
          modified = true;
        }
      }
      flags.silenceTrimmed = true;
      flags.updatedAt = nowIso;
    }

    if (checklist.steps.deEsser && (!skipDone || !flags.deEssed)) {
      working = applyDynamicBandDeEsserDsp(working, sr);
      flags.deEssed = true;
      flags.updatedAt = nowIso;
      modified = true;
    }

    if (checklist.steps.denoise && (!skipDone || !flags.denoised)) {
      let denoisedViaAi = false;
      if (aiConfig?.enabled && aiConfig.denoise === 'ai' && bridgeOnline) {
        try {
          const tempWav = encodePcm16Wav(working, sr, decoded.instrument);
          const enhanced = await bridgeClient.enhanceAudio(new Uint8Array(tempWav), {
            targetSampleRate: sr,
            capabilities: ['spectral-denoise', 'deepfilter'],
          });
          const aiDec = decodeWav(toPlainArrayBuffer(enhanced));
          if (aiDec.mono && aiDec.mono.length > 64) {
            working = new Float32Array(aiDec.mono);
            sr = aiDec.sampleRate;
            denoisedViaAi = true;
            modified = true;
          }
        } catch {
          // Fallback to deterministic DSP denoise
        }
      }
      if (!denoisedViaAi) {
        working = dcBlock(working, sr);
        const headLen = Math.min(working.length, Math.max(64, Math.round(sr * 0.1)));
        const np = computeNoiseProfile(working.subarray(0, headLen), sr);
        if (Number.isFinite(np.levelDbfs) && np.levelDbfs > -85) {
          working = reduceNoiseWithProfile(working, sr, np, { reductionDb: 9, removeHum: true });
        }
        modified = true;
      }
      flags.denoised = true;
      flags.updatedAt = nowIso;
    }

    let masterWaveOutputBuffer: ArrayBuffer | null = null;
    if (checklist.steps.upsampleMasterWave && (!skipDone || !flags.upsampledMasterWave)) {
      const upsampled = await runStep7UpsampleMasterWave({
        sampleName: sName,
        decoded,
        working,
        sr,
        isDrum,
        bridgeOnline,
        aiConfig,
      });
      working = upsampled.working;
      sr = upsampled.sr;
      masterWaveOutputBuffer = upsampled.masterWaveOutputBuffer;
      if (upsampled.modified) modified = true;
      flags.upsampledMasterWave = true;
      flags.updatedAt = nowIso;
    }

    if (modified) {
      const encoded = masterWaveOutputBuffer ?? encodePcm16Wav(working, sr, decoded.instrument);
      samples.set(sName, encoded);
      onSampleEnhanced?.(sName, encoded);
    }
  }
}
