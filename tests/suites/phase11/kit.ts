// ── Phase 11 suite / kit — fixtures compartidos ──

import type { AxionikEngineProfile, ExpandedModelWriterInput, ExpandedSpectralSource } from '../../../src/core/expandedModelWriter.ts';
import type { ExtendedRegion, ProcessConfig, SynthArticulationConfig } from '../../../src/core/types.ts';

export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

/** Fake espectral HD/longitud variable: el writer es length-driven. */
export function makeSpectral(partials: number, frames: number): ExpandedSpectralSource {
  const amps: Float32Array[] = [];
  const offs: Float32Array[] = [];
  for (let f = 0; f < frames; f++) {
    const a = new Float32Array(partials);
    const o = new Float32Array(partials);
    for (let i = 0; i < partials; i++) {
      a[i] = 1 / (i + 1);
      o[i] = (i - partials / 2) * 0.5;
    }
    amps.push(a);
    offs.push(o);
  }
  return {
    frameCount: frames,
    frameSpanHz: 55,
    gridFixed: true,
    ampsOf: (f) => amps[Math.min(f, frames - 1)],
    offsetsOf: (f) => offs[Math.min(f, frames - 1)],
    f0At: (f) => (f === 0 ? 0 : 110),
    isLayered: () => false,
    layerCount: 1,
    numFramesOf: () => frames,
    ampsOfLayer: (_l, f) => amps[Math.min(f, frames - 1)],
    offsetsOfLayer: (_l, f) => offs[Math.min(f, frames - 1)],
    f0AtLayer: (_l, f) => (f === 0 ? 0 : 110),
    layerNameAt: () => 'Root',
    layerWeightAt: () => 1,
    frameWeightAt: () => 1,
  };
}

export function makeProcessConfig(): ProcessConfig {
  return {
    modelNumber: 7,
    modelName: 'TESTMODEL11',
    complexity: 8,
    parameterSet: 3,
    dspAlgorithm: 'enhanced',
  };
}

function makeArticulation(): SynthArticulationConfig {
  const env = {
    delaySec: 0,
    attackSec: 0.01,
    holdSec: 0,
    decaySec: 0.2,
    sustainLevel: 0.8,
    releaseSec: 0.3,
  };
  const lfo = {
    enabled: false,
    delaySec: 0,
    freqHz: 5,
    toPitchCents: 0,
    toFilterCents: 0,
    toVolumeDb: 0,
  };
  return {
    ampEnvEnabled: true,
    ampEnv: { ...env },
    modEnvEnabled: false,
    modEnv: { ...env },
    modEnvToPitchCents: 0,
    filter: {
      enabled: true,
      type: 'lpf',
      cutoffHz: 8000,
      resonanceDb: 6,
      envToFilterCents: 0,
      velToFilterCents: 0,
      keytrackCents: 600,
    },
    vibLfo: { ...lfo },
    modLfo: { ...lfo },
    polyphony: 16,
    voiceMode: 'poly',
    glideTimeSec: 0,
  };
}

export function makeRegion(over: Partial<ExtendedRegion> & { roundRobinGroup?: string; roundRobinIndex?: number } = {}): ExtendedRegion {
  return {
    id: 'region-0',
    sampleName: 'piano_C4.wav',
    lowKey: 0,
    highKey: 127,
    rootKey: 60,
    lowVel: 1,
    highVel: 127,
    detune: 4,
    volume: -3,
    pan: 50,
    pitchKeytrack: 100,
    trigger: 'attack',
    keyFadeIn: 0,
    keyFadeOut: 0,
    velFadeIn: 0,
    velFadeOut: 0,
    fadeCurve: 'linear',
    loopMode: 'no_loop',
    loopStart: 0,
    loopEnd: 0,
    loopCrossfadeMs: 0,
    ...over,
  };
}

export function makeBaseInput(
  over: Partial<ExpandedModelWriterInput> = {}
): ExpandedModelWriterInput {
  return {
    slot: 3,
    modelName: 'TESTMODEL11',
    expandedName: 'Test Model Once',
    processConfig: makeProcessConfig(),
    spectral: makeSpectral(64, 4),
    regions: [makeRegion()],
    articulation: makeArticulation(),
    ...over,
  };
}

export const FULL_CAPS_ENGINE: AxionikEngineProfile = {
  generation: 'expanded-v1',
  caps: [
    'hd-spectral',
    'formant-pitch-split',
    'morph-2d',
    'morph-3d',
    'latent-ref',
    'surround',
    'hybrid-transient',
    'filter-v2',
    'fx-v2',
    'ai-provenance',
  ],
  maxPartials: 1024,
  maxFrames: 256,
};
