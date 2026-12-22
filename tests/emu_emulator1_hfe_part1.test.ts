import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeEmulator1Hfe,
  isEmulator1DiskImage,
  parseEmulator1Bank,
} from '@abdsynths/shared/formats/sampler/index.ts';
import { listZipSamplerProgramsCapped } from '../src/core/import/rawSampler/listing.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSampler/parse.ts';
import { buildEmuEmulator1Block, EMULATOR1_ENGINE_TYPE, EMULATOR1_TOLERANCE } from '../src/core/abdbank/emuEmulator1Bank.ts';
import { exportPresetToTarget } from '../cli/export/writeTargets.ts';
import { buildSyntheticEmulator1Hfe } from './suites/emuEmulator1Hfe/helpers.ts';

test('synthetic Emulator I HFE FM decodes cleanly and emits emulator1 .abdbank', async () => {
  const hfe = buildSyntheticEmulator1Hfe();
  assert.equal(isEmulator1DiskImage(hfe), true);
  const disk = decodeEmulator1Hfe(hfe);
  assert.equal(disk.badCrc, 0);

  const ab = hfe.buffer.slice(hfe.byteOffset, hfe.byteOffset + hfe.byteLength) as ArrayBuffer;
  const progs = await listZipSamplerProgramsCapped('Test_Brass - Bell.hfe', ab);
  assert.equal(progs.length, 3);
  assert.deepEqual(progs.map((p) => p.id), ['split', 'lower', 'upper']);

  const parsed = await parseUniversalSamplerCapped('Test_Brass - Bell.hfe', ab, undefined, 'split');
  assert.equal(parsed.regions.length, 3);
  assert.equal(parsed.regions[0].loopMode, 'loop_sustain');
  assert.equal(parsed.regions[1].loopMode, 'loop_continuous');
  assert.equal(parsed.regions[2].loopMode, 'no_loop');
  assert.equal(parsed.audioBuffers.size, 3);
  const z0 = (parsed.regions[0] as any).emulator1Zone;
  assert.equal(z0.naturalRelease, true);
  assert.equal(z0.hasLoop, true);
  assert.equal(z0.pitchTable.length, 25);
  assert.equal(z0.flags0, 0x14);
  assert.equal(z0.half, 0);

  const block = buildEmuEmulator1Block(parsed, new Map([['e1_a_z1', 'w1'], ['e1_a_z2', 'w2'], ['e1_b_z1', 'w3']]));
  assert.equal(block.engineTypeId, EMULATOR1_ENGINE_TYPE);
  assert.equal(block.schemaVersion, 2);
  assert.equal(block.measuredHardware, false);
  assert.equal(block.tolerance, EMULATOR1_TOLERANCE);
  assert.equal(block.zones.length, 3);
  assert.equal(block.zones[0].baseMidi, 36);
  assert.equal(block.zones[2].baseMidi, 60);
  assert.equal(block.zones[0].pitchTable.length, 25);
  assert.equal(block.banks.lower.soundType, 0);
  assert.equal(block.banks.lower.naturalRelease, true);
  assert.equal(block.banks.lower.keysPerZone, 12);
  assert.equal(block.banks.upper.naturalRelease, true);

  const exported = await exportPresetToTarget(parsed, 'abdbank', { bankName: 'Test_E1_Synth' });
  assert.ok(exported.data.length > 200);
});

test('flags0 bit 2 (0x04) sets naturalRelease independently of hasLoop', () => {
  const writeU16 = (buf: Uint8Array, off: number, v: number): void => {
    buf[off] = v & 0xff; buf[off + 1] = (v >> 8) & 0xff;
  };
  const makeBank = (flags0: number): Uint8Array => {
    const b = new Uint8Array(16 * 3584);
    b[0] = flags0; b[0x10] = 1; b[0x20] = 25;
    writeU16(b, 0x12, 0x20c0); writeU16(b, 0x14, 0x2100);
    writeU16(b, 0x18, 0x2180); writeU16(b, 0x1a, 0x0080); writeU16(b, 0x1c, 0x2200); writeU16(b, 0x1e, 0x00ff);
    return b;
  };
  const withNatRel = parseEmulator1Bank(makeBank(0x14), 0);
  assert.equal(withNatRel.naturalRelease, true);
  assert.equal(withNatRel.zones.length, 1);
  assert.equal(withNatRel.zones[0].hasLoop, true);

  const withoutNatRel = parseEmulator1Bank(makeBank(0x10), 0);
  assert.equal(withoutNatRel.naturalRelease, false);
  assert.equal(withoutNatRel.zones.length, 1);
  assert.equal(withoutNatRel.zones[0].hasLoop, true);
});