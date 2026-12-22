// ── phase32FormatsBlock2b / kit — fixtures y helpers compartidos ──

import { encodeWavPcm16 } from '../../../src/core/dsp/WavDecoder.ts';
import { createDefaultArticulation } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import type { ExtendedRegion } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/SamplerTypes.ts';

export let passed = 0;
export let failed = 0;

export async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${(e as Error).message}`);
  }
}

export function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

// Fixture con la forma historica del modelo (modelName/audioFiles/regions por grupo):
// los builders de formato la consumen como objeto plano, no como UniversalSamplerInstrument.
export interface SynthTestFixture {
  version: string;
  id: string;
  name: string;
  modelName: string;
  author: string;
  articulation: ReturnType<typeof createDefaultArticulation>;
  audioFiles: { id: string; name: string; data: ArrayBuffer; sampleRate: number; channels: number; frames: number }[];
  groups: { id: string; name: string; regions: ExtendedRegion[] }[];
}

export function makeSynthTestInstrument(): SynthTestFixture {
  const sr = 44100;
  const frames = 4410;
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.4;
    right[i] = Math.cos((2 * Math.PI * 440 * i) / sr) * 0.4;
  }
  const wavBuf = encodeWavPcm16([left, right], sr);

  return {
    version: '1.0.0',
    id: 'test-inst-b2b',
    name: 'HardwareSynth',
    modelName: 'HWSynth',
    author: 'ABDSynths',
    articulation: {
      ...createDefaultArticulation(),
      ampEnv: {
        ...createDefaultArticulation().ampEnv,
        attackSec: 0.05,
        decaySec: 0.3,
        sustainLevel: 0.8,
        releaseSec: 0.4,
      },
      filter: {
        ...createDefaultArticulation().filter,
        enabled: true,
        type: 'lpf',
        cutoffHz: 3500,
        poles: 2,
      },
      polyphony: 8,
      pitchBendUpSt: 2,
    },
    audioFiles: [
      {
        id: 'aud_1',
        name: 'synth_c4.wav',
        data: wavBuf,
        sampleRate: sr,
        channels: 2,
        frames,
      },
    ],
    groups: [
      {
        id: 'grp_1',
        name: 'Main',
        regions: [
          {
            id: 'reg_1',
            sampleName: 'synth_c4.wav',
            rootKey: 60,
            lowKey: 36,
            highKey: 84,
            lowVel: 1,
            highVel: 127,
            volume: 0,
            pan: 0,
            detune: 0,
            pitchKeytrack: 100,
            trigger: 'attack',
            keyFadeIn: 0,
            keyFadeOut: 0,
            velFadeIn: 0,
            velFadeOut: 0,
            fadeCurve: 'equal-power',
            loopMode: 'loop_continuous',
            loopStart: 1000,
            loopEnd: 4000,
            loopCrossfadeMs: 50,
            loops: [
              {
                id: '1',
                mode: 'loop_continuous',
                startFrame: 1000,
                endFrame: 4000,
                crossfadeMs: 50,
              },
            ],
          },
        ],
      },
    ],
  };
}