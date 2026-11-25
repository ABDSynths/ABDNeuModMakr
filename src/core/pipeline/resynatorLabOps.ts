// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Resinator v2 Neutral Calibration Lab Ops
// Encapsula la calibración C3/C5 y renderizado WASM fuera de src/ui/
// ─────────────────────────────────────────────────────────

import type { AxionikSpectralModel } from '@abdsynths/shared/contracts/axionikExpandedModel';
import { renderResynatorWasm } from '../dsp/ResynatorV2Wasm.ts';
import { midiNoteToHz } from '../dsp/WavDecoder.ts';
import {
  buildAxionikExpandedModel,
  type ExpandedSpectralSource,
} from '../expandedModelWriter.ts';
import type { ExtendedRegion, ProcessConfig, UnifiedSurfaceUiConfig } from '../types.ts';

export interface NeutralLabSynthesisResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  f0Hz: number;
}

function makeCalibrationNodeModel(f0Hz: number, brightFactor: number): AxionikSpectralModel {
  const partialCount = 64;
  const frameCount = 32;
  const frames = [];
  for (let t = 0; t < frameCount; t++) {
    const normT = t / (frameCount - 1);
    const attackEnv = Math.min(1, t / 5);
    const decayEnv = Math.exp(-normT * 1.4);
    const env = attackEnv * decayEnv;
    const amps: number[] = [];
    const offsets: number[] = [];
    const bandwidths: number[] = [];
    for (let k = 0; k < partialCount; k++) {
      const n = k + 1;
      const roll = Math.pow(n, -1.15 / brightFactor);
      amps.push((0.45 / partialCount) * 8 * roll * env);
      offsets.push(0);
      bandwidths.push(0.015 * Math.min(1, n / 32));
    }
    const formantEnvelopeDb: number[] = [];
    const residualBandsDb: number[] = [];
    for (let b = 0; b < 24; b++) {
      const dist = Math.abs(b - 7);
      formantEnvelopeDb.push(-6 - dist * 1.8);
      residualBandsDb.push(-48 - Math.abs(b - 14) * 1.2);
    }
    frames.push({
      amps,
      offsets,
      bandwidths,
      formantEnvelopeDb,
      residualBandsDb,
      f0Hz,
      timeSec: normT * 1.6,
      spatialQuad: [0.75, 0.75, 0.35, 0.35] as [number, number, number, number],
    });
  }
  return { partialCount, frameCount, frames };
}

function calibrationSourceOf(model: AxionikSpectralModel): ExpandedSpectralSource {
  const frames = model.frames;
  const at = (f: number): AxionikSpectralModel['frames'][number] =>
    frames[Math.min(Math.max(0, f), frames.length - 1)];
  return {
    frameCount: model.frameCount,
    frameSpanHz: 50,
    gridFixed: true,
    ampsOf: (f) => Float32Array.from(at(f).amps),
    offsetsOf: (f) => Float32Array.from(at(f).offsets),
    f0At: (f) => at(f).f0Hz ?? 220,
    isLayered: () => false,
    layerCount: 0,
    numFramesOf: () => 0,
    ampsOfLayer: () => new Float32Array(0),
    offsetsOfLayer: () => new Float32Array(0),
    f0AtLayer: () => 0,
    layerNameAt: () => '',
    layerWeightAt: () => 0,
    frameWeightAt: () => 0,
  };
}

function makeNeutralRegion(
  id: string,
  sampleName: string,
  lowKey: number,
  highKey: number,
  rootKey: number,
  lowVel: number,
  highVel: number,
  sampleRate: number
): ExtendedRegion {
  return {
    id, sampleName, lowKey, highKey, rootKey, lowVel, highVel,
    detune: 0, volume: 0, pan: 0, pitchKeytrack: 100, trigger: 'attack',
    keyFadeIn: 0, keyFadeOut: 0, velFadeIn: 0, velFadeOut: 0, fadeCurve: 'equal-power',
    loopMode: 'loop_continuous', loopStart: 0, loopEnd: 0, loopCrossfadeMs: 5, sampleRate,
  };
}

/**
 * Sintetiza una preescucha de calibración neutral (4 nodos C3/C5 x suave/fuerte)
 * usando `buildAxionikExpandedModel` + motor WASM `renderResynatorWasm`.
 */
export async function synthesizeNeutralLabResynatorV2(
  baseConfig: ProcessConfig,
  surfCfg: UnifiedSurfaceUiConfig,
  opts: {
    midiNote: number;
    velocity: number;
    hostBpm: number;
    sampleRate: number;
  }
): Promise<NeutralLabSynthesisResult> {
  const c3Soft = makeCalibrationNodeModel(130.81, 0.75);
  const c3Loud = makeCalibrationNodeModel(130.81, 1.35);
  const c5Soft = makeCalibrationNodeModel(523.25, 0.8);
  const c5Loud = makeCalibrationNodeModel(523.25, 1.4);

  const effectiveSurf: UnifiedSurfaceUiConfig = surfCfg.tempoSync
    ? {
        ...surfCfg,
        tempoSync: {
          ...surfCfg.tempoSync,
          targetBpm:
            Number.isFinite(opts.hostBpm) && opts.hostBpm > 0
              ? opts.hostBpm
              : surfCfg.tempoSync.targetBpm,
        },
      }
    : surfCfg;

  const sr = opts.sampleRate;
  const doc = buildAxionikExpandedModel({
    slot: 0,
    modelName: 'NeutralLab',
    expandedName: 'Neutral Lab',
    processConfig: { ...baseConfig, unifiedSurfaceConfig: effectiveSurf },
    spectral: calibrationSourceOf(c3Loud),
    spectralBySample: {
      'c3_p.wav': calibrationSourceOf(c3Soft),
      'c3_f.wav': calibrationSourceOf(c3Loud),
      'c5_p.wav': calibrationSourceOf(c5Soft),
      'c5_f.wav': calibrationSourceOf(c5Loud),
    },
    regions: [
      makeNeutralRegion('c3_p', 'c3_p.wav', 0, 59, 48, 1, 64, sr),
      makeNeutralRegion('c3_f', 'c3_f.wav', 0, 59, 48, 65, 127, sr),
      makeNeutralRegion('c5_p', 'c5_p.wav', 60, 127, 72, 1, 64, sr),
      makeNeutralRegion('c5_f', 'c5_f.wav', 60, 127, 72, 65, 127, sr),
    ],
    populateAdvancedSpectralExtensions: true,
    buildUnifiedSurface: true,
  });

  const holdSec = 1.6;
  const releaseSec = Math.min(
    2.5,
    Math.max(0.25, 0.35 + (surfCfg.releaseExtendSec ?? 0) * 0.6)
  );
  const velocity01 = Math.min(1, Math.max(0, opts.velocity / 127));
  const out = await renderResynatorWasm({
    modelJson: JSON.stringify(doc),
    midiNote: opts.midiNote,
    velocity01,
    seconds: holdSec,
    releaseSeconds: releaseSec,
    sampleRate: sr,
  });

  return {
    left: out.stereoL,
    right: out.stereoR,
    sampleRate: sr,
    f0Hz: midiNoteToHz(opts.midiNote),
  };
}
