import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  decodeEmulator1Hfe,
  isEmulator1DiskImage,
  listEmulator1DiskPrograms,
  parseEmulator1Track34,
  encodeEmulator1BinToAbdSeq,
  encodeEmulator1BinToMidi,
} from '@abdsynths/shared/formats/sampler/index.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSampler/parse.ts';
import { exportPresetToTarget } from '../cli/export/writeTargets.ts';

test('real Emulator I HFE corpus (147 disks) decodes with 0 CRC errors and exports oracle .abdbanks', async (t) => {
  const corpusRoot = 'D:\\\\desarrollos\\\\ABDSynths\\\\_RESOURCES\\\\E-MU\\\\emulator I';
  if (!fs.existsSync(corpusRoot)) {
    t.skip('Emulator I HFE corpus directory not present');
    return;
  }
  const hfePaths: string[] = [];
  const walk = (dir: string): void => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.toLowerCase().endsWith('.hfe')) hfePaths.push(full);
    }
  };
  walk(corpusRoot);
  assert.equal(hfePaths.length, 147);

  for (const p of hfePaths) {
    const bytes = new Uint8Array(fs.readFileSync(p));
    assert.equal(isEmulator1DiskImage(bytes), true, `isEmulator1DiskImage failed: ${p}`);
    const decoded = decodeEmulator1Hfe(bytes);
    assert.equal(decoded.badCrc, 0, `badCrc=${decoded.badCrc} on ${p}`);
    const progs = listEmulator1DiskPrograms(bytes, path.basename(p));
    assert.ok(progs.length >= 1, `no programs on ${p}`);
  }

  const oracleDir = path.join(os.tmpdir(), 'opencode', 'emulator1_oracle');
  fs.mkdirSync(oracleDir, { recursive: true });
  const sampleDisks = [
    path.join(corpusRoot, 'Emu Emulator - Master Sound Library (updated, incomplete)', '#1 Trombone - Trumpet.hfe'),
    path.join(corpusRoot, 'Emu Emulator - Master Sound Library (updated, incomplete)', '#17 Male Voices - Mixed Choir.hfe'),
    path.join(corpusRoot, 'Emu Emulator - Master Sound Library (updated, incomplete)', '#33 Rhodes - Rhodes.hfe'),
  ];
  for (const diskPath of sampleDisks) {
    const bytes = fs.readFileSync(diskPath);
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const parsed = await parseUniversalSamplerCapped(path.basename(diskPath), ab, undefined, 'split');
    assert.ok(parsed.regions.length >= 2);
    const out = await exportPresetToTarget(parsed, 'abdbank');
    fs.writeFileSync(path.join(oracleDir, out.filename), out.data);
  }
});

test('Track 34 sequencer decoder handles [t, e] wrap, 0xFF skip, MIDI and .abdseq export', () => {
  const t34 = new Uint8Array(3584);
  const w16 = (off: number, v: number): void => { t34[off] = v & 0xff; t34[off + 1] = (v >> 8) & 0xff; };
  w16(0, 0x0408); w16(2, 12); w16(4, 0x0414); w16(6, 2);
  t34.set([0, 0x80 | 12, 250, 12, 10, 0x80 | 24, 12, 0xff, 40, 24, 40, 0xfe], 8);
  t34.set([0, 0xfe], 20);
  t34[3583] = 0x62;

  const parsed = parseEmulator1Track34(t34);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.derivedBpm, 120);
  assert.equal(parsed.bins[0].notes.length, 2);
  assert.deepEqual(parsed.bins[0].notes[0], { midiNote: 48, startTick: 0, durationTicks: 500, velocity: 100 });
  assert.deepEqual(parsed.bins[0].notes[1], { midiNote: 60, startTick: 532, durationTicks: 60, velocity: 100 });

  const mid = encodeEmulator1BinToMidi(parsed.bins[0], 'Test Seq', parsed.derivedBpm);
  assert.equal(Buffer.from(mid.subarray(0, 4)).toString('ascii'), 'MThd');
  assert.equal(Buffer.from(mid.subarray(14, 18)).toString('ascii'), 'MTrk');

  const seq = encodeEmulator1BinToAbdSeq(parsed.bins[0], 'Test Seq', parsed.derivedBpm);
  assert.equal(seq.formatId, 'abdseq');
  assert.equal(seq.version, 1);
  assert.equal(seq.ppq, 96);
});

test('exportPresetToTarget embeds Track 34 sequences and .mid inside .abdbank', async (t) => {
  const celloPath = 'D:\\\\desarrollos\\\\ABDSynths\\\\_RESOURCES\\\\E-MU\\\\emulator I\\\\Emu Emulator - Master Sound Library (updated, incomplete)\\\\#19 Cello - Cello.hfe';
  if (!fs.existsSync(celloPath)) { t.skip('Sample HFE not present'); return; }
  const bytes = fs.readFileSync(celloPath);
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const parsed = await parseUniversalSamplerCapped(path.basename(celloPath), ab, undefined, 'split');
  const out = await exportPresetToTarget(parsed, 'abdbank', { bankName: 'Test_Cello_Seq' });
  const text = Buffer.from(out.data).toString('latin1');
  assert.ok(text.includes('\"sequences\":[{'), 'manifest should embed sequences[]');
  assert.ok(text.includes('sequences/seq_bin1.mid'), 'ZIP should embed sequences/seq_bin1.mid');
  assert.ok(text.includes('MThd'), 'ZIP should contain SMF header');
});