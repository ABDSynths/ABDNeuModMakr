import { findOptimalZeroCrossingLoop } from '@abdsynths/shared/dsp/slicer-loops/zeroCrossing.ts';
import type {
  MasterPromotionMethod,
  MasterWaveConfig,
  MasterWaveResult,
} from '../../types.ts';
import { clamp } from '../DspMath.ts';
import {
  decodeAiff,
  decodeWav,
  encodeWavPcm24,
  resampleAudioChannel,
  type AiffInstrumentInfo,
} from '../WavDecoder.ts';
import {
  DEFAULT_MASTER_WAVE_CONFIG,
  getActiveAiEnhancementProvider,
} from './aiBridgeProvider.ts';
import { applyDspEnhancement96k } from './dspEnhancement96k.ts';
import { expandShortLoopAndRelocate } from './loopExpansion.ts';
import { expandSpatialChannels } from './spatialOps.ts';

/**
 * 8.1..8.4 Full Master Wave Promotion Pipeline:
 * Takes a decoded audio buffer (or raw WAV/AIFF bytes) and promotes it to the
 * 24-bit PCM / 96.000 Hz Master Wave Standard with Short-Loop Expansion,
 * Auto-Loop Relocator, Spatial Expansion (Original / Stereo / Quad Surround),
 * and Direct / DSP-Enhanced / AI-Bridge processing.
 */
export async function promoteBufferToMasterWave(
  rawBuffer: ArrayBuffer,
  sampleName: string,
  zoneId: string,
  config: Partial<MasterWaveConfig> = {},
  loopMeta?: {
    rootKey?: number;
    detuneCents?: number;
    loopStart?: number;
    loopEnd?: number;
    loopMode?: AiffInstrumentInfo['loopMode'];
    sustainWindowHint?: { loopStart: number; loopEnd: number };
  }
): Promise<{
  wav24Buffer: ArrayBuffer;
  channels: Float32Array[];
  result: MasterWaveResult;
}> {
  const cfg: MasterWaveConfig = { ...DEFAULT_MASTER_WAVE_CONFIG, ...config };
  const targetRate = clamp(cfg.targetSampleRate || 96000, 44100, 192000);

  const view = new DataView(rawBuffer);
  const magic =
    rawBuffer.byteLength >= 4
      ? String.fromCharCode(
          view.getUint8(0),
          view.getUint8(1),
          view.getUint8(2),
          view.getUint8(3)
        )
      : '';
  const decoded = magic === 'FORM' ? decodeAiff(rawBuffer) : decodeWav(rawBuffer);

  const origRate = decoded.sampleRate;
  const origDurationSec = decoded.durationSec;
  const origLoopStart = loopMeta?.loopStart ?? decoded.instrument?.loopStart ?? 0;
  const origLoopEnd = loopMeta?.loopEnd ?? decoded.instrument?.loopEnd ?? 0;

  const loopStage = expandShortLoopAndRelocate(
    decoded.channels,
    origRate,
    origLoopStart,
    origLoopEnd,
    cfg.minLoopDurationSec,
    loopMeta?.sustainWindowHint
  );

  let workingChannels = loopStage.channels;
  let workingRate = origRate;
  let finalLoopStart = loopStage.loopStart;
  let finalLoopEnd = loopStage.loopEnd;
  let methodUsed: MasterPromotionMethod = cfg.promotionMethod;
  let aiProviderUsed: string | undefined;

  if (cfg.promotionMethod === 'ai-bridge') {
    const provider = getActiveAiEnhancementProvider();
    try {
      const avail = await provider.isAvailable(cfg.aiBridgeEndpoint);
      if (avail) {
        const aiRes = await provider.enhance({
          channels: workingChannels,
          sampleRate: workingRate,
          targetSampleRate: targetRate,
          capabilities: ['audiosr', 'bigvgan'],
          loopStart: finalLoopStart,
          loopEnd: finalLoopEnd,
          targetLoopDurationSec: cfg.minLoopDurationSec,
          endpoint: cfg.aiBridgeEndpoint,
        });
        workingChannels = aiRes.channels;
        workingRate = aiRes.sampleRate;
        if (typeof aiRes.loopStart === 'number' && typeof aiRes.loopEnd === 'number') {
          finalLoopStart = aiRes.loopStart;
          finalLoopEnd = aiRes.loopEnd;
        }
        aiProviderUsed = aiRes.providerName;
      } else {
        methodUsed = 'dsp-enhanced';
        aiProviderUsed = 'fallback (bridge unavailable → DSP lineal)';
      }
    } catch (err) {
      methodUsed = 'dsp-enhanced';
      aiProviderUsed = `fallback (bridge error: ${err instanceof Error ? err.message : String(err)} → DSP lineal)`;
    }
  }

  if (workingRate !== targetRate) {
    const rateRatio = targetRate / workingRate;
    workingChannels = workingChannels.map((ch) =>
      resampleAudioChannel(ch, workingRate, targetRate)
    );
    finalLoopStart = Math.round(finalLoopStart * rateRatio);
    finalLoopEnd = Math.round(finalLoopEnd * rateRatio);
    workingRate = targetRate;
  }

  const snap96k = findOptimalZeroCrossingLoop(
    workingChannels,
    workingRate,
    finalLoopStart,
    finalLoopEnd
  );
  finalLoopStart = snap96k.loopStart;
  finalLoopEnd = snap96k.loopEnd;

  if (methodUsed === 'dsp-enhanced') {
    workingChannels = applyDspEnhancement96k(workingChannels, workingRate, {
      originalSampleRate: origRate,
      enableDenoiseGate: cfg.enableDenoiseGate,
      enableBandwidthExtension: cfg.enableBandwidthExtension,
    });
  }

  const spatialChannels = expandSpatialChannels(workingChannels, workingRate, cfg.channelLayout);

  const rootKey = loopMeta?.rootKey ?? decoded.instrument?.rootKey ?? 60;
  const detune = loopMeta?.detuneCents ?? decoded.instrument?.detune ?? 0;
  const wav24Buffer = encodeWavPcm24(spatialChannels, workingRate, {
    rootKey,
    detune,
    loopStart: finalLoopStart,
    loopEnd: finalLoopEnd,
    loopMode: loopMeta?.loopMode ?? decoded.instrument?.loopMode ?? 'loop_continuous',
  });

  const baseStem = sampleName.replace(/\.(wav|aif|aiff)$/i, '');
  const masterSampleName = baseStem.endsWith('_96k24b')
    ? `${baseStem}.wav`
    : `${baseStem}_96k24b.wav`;

  const masterSamples = spatialChannels[0]?.length ?? 0;
  const masterDurationSec = Number((masterSamples / workingRate).toFixed(3));
  const loopDurationSec = Number(
    Math.max(0, (finalLoopEnd - finalLoopStart) / workingRate).toFixed(3)
  );

  return {
    wav24Buffer,
    channels: spatialChannels,
    result: {
      zoneId,
      sampleName,
      masterSampleName,
      originalSampleRate: origRate,
      masterSampleRate: workingRate,
      bitDepth: 24,
      numChannels: spatialChannels.length,
      originalDurationSec: Number(origDurationSec.toFixed(3)),
      masterDurationSec,
      loopExpanded: loopStage.loopExpanded,
      loopStart: finalLoopStart,
      loopEnd: finalLoopEnd,
      loopDurationSec,
      zeroCrossingCorrelation: snap96k.zeroCrossingCorrelation,
      promotionMethodUsed: methodUsed,
      aiProviderUsed,
    },
  };
}
