// ─────────────────────────────────────────────────────────
// tests/roland_s7xx_abdbank.test.ts
// Round-trip físico y bloque `rolandS7xx` en .abdbank.
// ─────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWavPcm16 } from '../src/core/dsp/WavDecoder.ts';
import { buildCanonicalAbdbank } from '../src/core/abdbank/builder.ts';
import type { AbdbankSampleEntry } from '../src/core/abdbank/types.ts';
import {
  ROLAND_S7XX_ENGINE_TYPE,
  buildRolandS7xxBlock,
  extractRolandS7xxPhysicalPatch,
  hzToTvf,
  msToRolandRate,
  rolandRateToMs,
  tvfToHz,
} from '../src/core/abdbank/rolandS7xxBank.ts';

test('roland s7xx curves round-trip within hardware quantization', () => {
  for (const hz of [50, 200, 632, 2000, 6300, 15000]) {
    const tvf = hzToTvf(hz);
    const back = tvfToHz(tvf);
    assert.ok(Math.abs(back - hz) / hz < 0.08, `cutoff ${hz} -> ${tvf} -> ${back}`);
  }
  for (const ms of [8, 25, 120, 500, 1500, 4000]) {
    const rate = msToRolandRate(ms);
    const back = rolandRateToMs(rate);
    assert.ok(Math.abs(back - ms) / ms < 0.08, `time ${ms} -> ${rate} -> ${back}`);
  }
});

test('extractRolandS7xxPhysicalPatch and buildCanonicalAbdbank propagate physical params', () => {
  const partialInput = {
    name: 'Warm_Pad_P1',
    filterMode: 1,
    cutoff: 84,
    resonance: 40,
    tvaRates: [110, 75, 50, 65],
    tvaLevels: [127, 105, 88],
    smt: [{ sampleIndex: 0, waveId: 'w_0', velLow: 1, velHigh: 127 }],
  };

  const physical = extractRolandS7xxPhysicalPatch(partialInput);
  assert.ok((physical.cutoffHz ?? 0) > 1500 && (physical.cutoffHz ?? 0) < 2500);
  assert.ok((physical.ampEnv4T4L?.t1Ms ?? 0) > 5);
  assert.equal(physical.filterType, 'lpf24');

  const block = buildRolandS7xxBlock({
    name: 'Warm Pad',
    analogFeel: 18,
    partials: [partialInput],
  });
  assert.equal(block.engineTypeId, ROLAND_S7XX_ENGINE_TYPE);

  const wav = encodeWavPcm16([new Float32Array(128)], 44100);
  const samples: AbdbankSampleEntry[] = [
    { name: 'pad', data: new Uint8Array(wav), rootKey: 60, lowKey: 0, highKey: 127 },
  ];

  const built = buildCanonicalAbdbank(samples, {
    bankId: 'test_roland_s7xx',
    bankName: 'Test Roland S7xx',
    targetHardwareFamily: 'Roland S-7xx Clean-Room Compatible',
    physicalPatchTemplate: physical,
    manifestExtra: { rolandS7xx: block },
  });

  const manifest = built.manifest as unknown as Record<string, any>;
  const tone = manifest.tones[0];
  assert.ok(tone.partials[0].cutoffHz > 1500);
  assert.ok(tone.partials[0].ampEnv4T4L.t1Ms > 5);
  assert.equal(manifest.rolandS7xx.engineTypeId, ROLAND_S7XX_ENGINE_TYPE);
});
