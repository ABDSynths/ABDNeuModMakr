import { findOptimalZeroCrossingLoop } from '@abdsynths/shared/dsp/slicer-loops/zeroCrossing.ts';
import type { MasterWaveConfig } from '../../types.ts';
import { clamp } from '../DspMath.ts';
import { SpectralModelData } from '../GridIndicator.ts';
import { encodeWavPcm24, midiNoteToHz } from '../WavDecoder.ts';
import { DEFAULT_MASTER_WAVE_CONFIG } from './aiBridgeProvider.ts';
import { applyDspEnhancement96k } from './dspEnhancement96k.ts';
import { expandSpatialChannels } from './spatialOps.ts';

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * 8.3 Regeneración desde la Librería Original (`NeuronDB` `.scape` + `.sphere` -> WAV Maestro 24-bit / 96 kHz):
 * Reconstructs a high-definition Master Wave from a `SpectralModelData` using Catmull-Rom
 * cubic spline interpolation across temporal frames, coherent phase integration,
 * Bandwidth Extension (BWE), and Stereo/Quad Surround spatialization.
 */
export function regenerateMasterWaveFromModel(
  model: SpectralModelData,
  rootKey = 60,
  durationSec = 4.0,
  config: Partial<MasterWaveConfig> = {}
): {
  wav24Buffer: ArrayBuffer;
  channels: Float32Array[];
  loopStart: number;
  loopEnd: number;
} {
  const cfg: MasterWaveConfig = { ...DEFAULT_MASTER_WAVE_CONFIG, ...config };
  const sampleRate = clamp(cfg.targetSampleRate || 96000, 44100, 192000);
  const numSamples = Math.max(1024, Math.round(durationSec * sampleRate));
  const mono = new Float32Array(numSamples);

  const f0 = Math.max(20, model.frameF0 > 0 ? model.frameF0 : midiNoteToHz(rootKey));
  const numFrames = Math.max(1, model.numFramesOf(0));
  const nyquist = sampleRate * 0.46;

  for (let p = 0; p < 64; p++) {
    const harmNum = p + 1;
    if (harmNum * f0 >= nyquist) break;

    let maxPartialAmp = model.amplitudes[p] ?? 0;
    for (let f = 0; f < numFrames; f++) {
      maxPartialAmp = Math.max(maxPartialAmp, model.ampsOfLayer(0, f)[p] ?? 0);
    }
    if (maxPartialAmp < 1e-4) continue;

    let phase = (p * 0.61803398875 * 2 * Math.PI) % (2 * Math.PI);
    const twoPiOverSr = (2 * Math.PI) / sampleRate;

    for (let i = 0; i < numSamples; i++) {
      const pos = (i / Math.max(1, numSamples - 1)) * Math.max(0, numFrames - 1);
      const fIdx = Math.floor(pos);
      const frac = pos - fIdx;

      const f0Idx = Math.max(0, fIdx - 1);
      const f1Idx = Math.min(numFrames - 1, fIdx);
      const f2Idx = Math.min(numFrames - 1, fIdx + 1);
      const f3Idx = Math.min(numFrames - 1, fIdx + 2);

      const amp =
        numFrames >= 3
          ? Math.max(
              0,
              catmullRom(
                model.ampsOfLayer(0, f0Idx)[p],
                model.ampsOfLayer(0, f1Idx)[p],
                model.ampsOfLayer(0, f2Idx)[p],
                model.ampsOfLayer(0, f3Idx)[p],
                frac
              )
            )
          : (model.ampsOfLayer(0, f1Idx)[p] ?? model.amplitudes[p] ?? 0);

      const offHz =
        numFrames >= 3
          ? catmullRom(
              model.offsetsOfLayer(0, f0Idx)[p],
              model.offsetsOfLayer(0, f1Idx)[p],
              model.offsetsOfLayer(0, f2Idx)[p],
              model.offsetsOfLayer(0, f3Idx)[p],
              frac
            )
          : (model.offsetsOfLayer(0, f1Idx)[p] ?? model.frequencyOffsets[p] ?? 0);

      const instFreq = Math.max(20, harmNum * f0 + offHz);
      phase += instFreq * twoPiOverSr;
      mono[i] += amp * Math.sin(phase);
    }
  }

  let peak = 0;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(mono[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-6) {
    const gain = 0.84 / peak;
    for (let i = 0; i < numSamples; i++) {
      mono[i] *= gain;
    }
  }

  const enhanced = applyDspEnhancement96k([mono], sampleRate, {
    originalSampleRate: 44100,
    enableDenoiseGate: cfg.enableDenoiseGate,
    enableBandwidthExtension: cfg.enableBandwidthExtension,
  });

  const spatial = expandSpatialChannels(
    enhanced,
    sampleRate,
    cfg.channelLayout === 'original' ? 'stereo' : cfg.channelLayout
  );

  const loopSnap = findOptimalZeroCrossingLoop(
    spatial,
    sampleRate,
    Math.floor(numSamples * 0.28),
    Math.floor(numSamples * 0.92)
  );

  const wav24Buffer = encodeWavPcm24(spatial, sampleRate, {
    rootKey,
    detune: 0,
    loopStart: loopSnap.loopStart,
    loopEnd: loopSnap.loopEnd,
    loopMode: 'loop_continuous',
  });

  return {
    wav24Buffer,
    channels: spatial,
    loopStart: loopSnap.loopStart,
    loopEnd: loopSnap.loopEnd,
  };
}
