// ── phase32FormatsBlock1 / kit — fixtures y helpers compartidos ──

import assert from 'node:assert/strict';
import { encodeWavPcm16 } from '../../../src/core/dsp/WavDecoder.ts';
import { createDefaultArticulation } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';
import type { UniversalSamplerInstrument, ExtendedRegion } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';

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
export function assertCloseTo(actual: number | undefined, expected: number, tolerance = 1, label = ''): void {
  assert.notEqual(actual, undefined, `${label} should be defined`);
  assert.ok(
    Math.abs((actual ?? 0) - expected) <= tolerance,
    `${label ? label + ': ' : ''}expected ${actual} to be within ±${tolerance} of ${expected}`
  );
}
export function makeTestSineWav(sampleRate = 44100, frames = 4410): ArrayBuffer {
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    ch[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.5;
  }
  return encodeWavPcm16([ch], sampleRate, {
    rootKey: 60,
    lowKey: 36,
    highKey: 84,
    lowVelocity: 1,
    highVelocity: 127,
    detune: 0,
    gainDb: 0,
    loopMode: 'loop_continuous',
    loopStart: 400,
    loopEnd: 3600,
  });
}
export function makeRichTestInstrument(): UniversalSamplerInstrument {
  const wavBuf = makeTestSineWav(44100, 4410);
  const audioPool = new Map<string, ArrayBuffer>([['TestLead.wav', wavBuf]]);
  const articulation = createDefaultArticulation();
  articulation.ampEnvEnabled = true;
  articulation.ampEnv = {
    delaySec: 0,
    attackSec: 0.02,
    holdSec: 0,
    decaySec: 0.35,
    sustainLevel: 0.75,
    releaseSec: 0.45,
    velModDepth: 85,
  };
  articulation.filter = {
    enabled: true,
    type: 'lpf',
    poles: 4,
    cutoffHz: 2400,
    resonanceDb: 6,
    envToFilterCents: 1800,
    velToFilterCents: 0,
    keytrackCents: 600,
    filterEnv: {
      delaySec: 0,
      attackSec: 0.015,
      holdSec: 0,
      decaySec: 0.25,
      sustainLevel: 0.4,
      releaseSec: 0.3,
      velModDepth: 0,
    },
  };
  articulation.pitchEnv = {
    enabled: true,
    depthCents: 1200,
    env: {
      delaySec: 0,
      attackSec: 0.01,
      holdSec: 0,
      decaySec: 0.12,
      sustainLevel: 0,
      releaseSec: 0.1,
      velModDepth: 0,
    },
  };
  articulation.polyphony = 16;
  articulation.pitchBendUpSt = 2;
  articulation.pitchBendDownSt = 2;

  const region: ExtendedRegion = {
    id: 'reg-1',
    sampleName: 'TestLead.wav',
    lowKey: 36,
    highKey: 84,
    rootKey: 60,
    lowVel: 10,
    highVel: 120,
    detune: 15,
    volume: -3.0,
    pan: 20,
    pitchKeytrack: 100,
    trigger: 'attack',
    playLogic: 'round_robin',
    seqPosition: 1,
    seqLength: 2,
    sampleStartFrame: 120,
    sampleEndFrame: 4200,
    reversed: true,
    groupId: 'grp-lead',
    groupName: 'LeadGroup',
    muteGroup: 3,
    keyswitchNote: 24,
    keyFadeIn: 4,
    keyFadeOut: 6,
    velFadeIn: 8,
    velFadeOut: 10,
    fadeCurve: 'equal-power',
    loopMode: 'loop_continuous',
    loopStart: 500,
    loopEnd: 3500,
    loopCrossfadeMs: 20,
    loops: [
      {
        id: 'loop-1',
        mode: 'loop_continuous',
        startFrame: 500,
        endFrame: 3500,
        crossfadeMs: 20,
      },
    ],
    hasPlaybackOverride: true,
  };

  return {
    id: 'test-rich-inst',
    name: 'RichLead',
    expandedName: 'Rich Test Lead',
    metadata: {
      author: 'ABDSynths QA',
      license: 'CC-BY 4.0',
      category: 'Synthesizer',
      description: 'Fase 32.3 & 32.4 round-trip test instrument',
    },
    articulation,
    groups: [
      {
        id: 'grp-lead',
        name: 'LeadGroup',
        muteGroup: 3,
        keyswitchNote: 24,
        polyphony: 16,
        playLogic: 'round_robin',
        trigger: 'attack',
        volumeDb: 0,
        pan: 0,
        tuneCents: 0,
      },
    ],
    regions: [region],
    modMatrix: [],
    parameters: {},
    audioPool,
  };
}
export function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}
