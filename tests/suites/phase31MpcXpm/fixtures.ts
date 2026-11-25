// ── Phase 31 suite / fixtures — regiones de origen, WAV y sesión de export ──

import type { MpcSourceRegion } from '../../../src/formats/MpcXpmFormat.ts';
import { encodeWavPcm16 } from '../../../src/core/dsp/WavDecoder.ts';
import type { Session } from '../../../src/core/types.ts';

export const REGIONS: MpcSourceRegion[] = [
  { sampleName: 'Bass_C2.wav', lowKey: 36, highKey: 47, rootKey: 36, lowVel: 1, highVel: 63, volumeDb: -3, pan: -10, tuneCents: 125, loopStart: 100, loopEnd: 9000, loopEnabled: true, sampleFrames: 10000 },
  { sampleName: 'Bass_C2_hard.wav', lowKey: 36, highKey: 47, rootKey: 36, lowVel: 64, highVel: 127, volumeDb: 0, pan: 0, tuneCents: 0, loopStart: 0, loopEnd: 0, loopEnabled: false, sampleFrames: 10000 },
  { sampleName: 'Bass_C3.wav', lowKey: 48, highKey: 59, rootKey: 48, lowVel: 1, highVel: 127, volumeDb: 0, pan: 0, tuneCents: 0, loopStart: 0, loopEnd: 0, loopEnabled: false, sampleFrames: 8000 },
  { sampleName: 'KeyOff.wav', lowKey: 36, highKey: 59, rootKey: 48, lowVel: 1, highVel: 127, volumeDb: -12, pan: 0, tuneCents: 0, loopStart: 0, loopEnd: 0, loopEnabled: false, sampleFrames: 2000, release: true },
];

/** WAV PCM16 de un seno de 256 frames: la muestra que exporta el escenario MPC. */
export function makeBellWav(): ArrayBuffer {
  const sine = new Float32Array(256);
  for (let i = 0; i < sine.length; i++) sine[i] = Math.sin((2 * Math.PI * i) / 32) * 0.5;
  return encodeWavPcm16([sine], 44100);
}

/** Sesión mínima (1 zona + 1 región extendida) para el exportador / sampler universal. */
export function makeMockSession(): Session {
  return {
    id: 'sess-mpc-exp',
    name: 'SynthBell',
    zones: [
      {
        id: 'z1',
        lowKey: 36,
        rootKey: 60,
        highKey: 84,
        sampleLow: 'Bell_C3.wav',
        sampleHigh: null,
        detune: 0,
        volume: 0,
        pan: 0,
      },
    ],
    extendedRegions: [
      {
        id: 'r1',
        sampleName: 'Bell_C3.wav',
        lowKey: 36,
        highKey: 84,
        rootKey: 60,
        lowVel: 1,
        highVel: 127,
        detune: 0,
        volume: 0,
        pan: 0,
        pitchKeytrack: 100,
        trigger: 'attack',
        keyFadeIn: 0,
        keyFadeOut: 0,
        velFadeIn: 0,
        velFadeOut: 0,
        fadeCurve: 'equal-power',
        loopMode: 'loop_continuous',
        loopStart: 32,
        loopEnd: 224,
        loopCrossfadeMs: 5,
        muteGroup: 2,
        sampleStartFrame: 0,
        sampleEndFrame: 256,
      },
    ],
    processConfig: {
      modelNumber: 1,
      modelName: 'SynthBell',
      expandedName: 'SynthBell Extended',
      complexity: 8,
      parameterSet: 2,
    },
    dirty: false,
    createdAt: new Date().toISOString(),
    modifiedAt: new Date().toISOString(),
  };
}
