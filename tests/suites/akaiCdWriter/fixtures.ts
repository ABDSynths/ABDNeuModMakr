// ─────────────────────────────────────────────────────────
// akaiCdWriter — fixture shared by the writer suite
// ─────────────────────────────────────────────────────────

import type { AkaiCdImageOptions, AkaiCdProgramInput, AkaiCdSampleInput } from '../../../src/core/export/akaiCdTypes.ts';

export function rampPcm(length: number, scale = 20000): Int16Array {
  const pcm = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    pcm[i] = Math.round(Math.sin((i / length) * Math.PI * 2) * scale);
  }
  return pcm;
}

export const SAMP_PCM = rampPcm(512);
export const BASS_PCM = rampPcm(64, 8000);

export const SAMP: AkaiCdSampleInput = {
  name: 'SAMP',
  pcm16: SAMP_PCM,
  sampleRate: 44100,
  rootNote: 60,
  loop: { end: 400, length: 101 },
};

export const BASS: AkaiCdSampleInput = {
  name: 'BASS',
  pcm16: BASS_PCM,
  sampleRate: 22050,
  rootNote: 36,
};

export const PIANO: AkaiCdProgramInput = {
  name: 'PIANO',
  midiProgram: 3,
  polyphony: 16,
  volume: 90,
  keygroups: [
    {
      lowKey: 24,
      highKey: 59,
      zones: [{ sample: 'SAMP', lowVelocity: 1, highVelocity: 127 }],
    },
    {
      lowKey: 60,
      highKey: 96,
      zones: [
        { sample: 'SAMP', lowVelocity: 1, highVelocity: 64, loudness: -3 },
        { sample: 'BASS', lowVelocity: 65, highVelocity: 127 },
      ],
    },
  ],
};

export function imageOptions(overrides: Partial<AkaiCdImageOptions> = {}): AkaiCdImageOptions {
  return {
    volumeName: 'TEST',
    programs: [PIANO],
    samples: [SAMP, BASS],
    partitionBlocks: 32,
    ...overrides,
  };
}

/** Clúster del primer fichero y tamaño de cada uno, en orden de directorio. */
export function entryAt(image: Uint8Array, index: number): { type: number; size: number; start: number } {
  const base = 3 * 0x2000 + index * 24;
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  return {
    type: image[base + 16],
    size: image[base + 17] | (image[base + 18] << 8) | (image[base + 19] << 16),
    start: view.getUint16(base + 20, true),
  };
}
