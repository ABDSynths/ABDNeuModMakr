// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai .bin + .cue pairing in the import flow
// A .bin whose partition sits past the container scan window is only
// readable when the .cue travels with it to the capped wrappers.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { createMockS1000Disk } from './suites/phase32FormatsAkaiDisk/fixtures/s1000.ts';
import {
  collectImportSiblings,
  findCueSheet,
  pairedBinName,
} from '../src/core/import/rawSampler/akaiCue.ts';
import {
  listZipSamplerProgramsCapped,
  parseUniversalSamplerCapped,
} from '../src/core/import/rawSamplerParsers.ts';

const SECTOR = 2048;
// AkaiDiskContainer only scans 4096 sectors; the partition starts just after.
const PREGAP_SECTORS = 4096;

const CUE = [
  'FILE "disc.bin" BINARY',
  '  TRACK 01 MODE1/2048',
  '    INDEX 01 00:54:46',
  '',
].join('\n');

const siblings = new Map([['disc.cue', new TextEncoder().encode(CUE)]]);

function buildBin(): ArrayBuffer {
  const disk = createMockS1000Disk();
  const bin = new Uint8Array(PREGAP_SECTORS * SECTOR + disk.length);
  bin.set(disk, PREGAP_SECTORS * SECTOR);
  return bin.buffer;
}

const bin = buildBin();

// 1. Pairing is by stem or by the FILE directive, never by guessing.
assert.equal(findCueSheet('disc.bin', siblings), CUE);
assert.equal(findCueSheet('folder/DISC.BIN', siblings), CUE);
assert.equal(findCueSheet('other.bin', siblings), undefined);
assert.equal(findCueSheet('disc.bin'), undefined);

// 2. Without the sheet the same .bin yields no programs; the cue is required.
assert.equal((await listZipSamplerProgramsCapped('disc.bin', bin)).length, 0);
await assert.rejects(() => parseUniversalSamplerCapped('disc.bin', bin));

// 3. With the sheet the wrappers forward it: listing and parsing both work.
const programs = await listZipSamplerProgramsCapped('disc.bin', bin, siblings);
assert.equal(programs.length, 2);
assert.equal(programs[0].name, 'FION');
assert.equal(programs[1].name, 'BASS');

const parsed = await parseUniversalSamplerCapped('disc.bin', bin, siblings);
assert.equal(parsed.presetName, 'FION');
assert.equal(parsed.regions.length, 1);
assert.equal(parsed.regions[0].sampleName, 'SAMP');

// 4. A .bin that is not an Akai image is rejected even with its sheet.
const notAkai = new Uint8Array(4096).fill(0x41).buffer;
await assert.rejects(() => parseUniversalSamplerCapped('disc.bin', notAkai, siblings));

// 5. App selection path: picking the .cue resolves its .bin as the primary and
//    the sheet lands in the sibling map the modal hands to the parser.
const picked = [
  { name: 'disc.cue', buffer: new TextEncoder().encode(CUE).buffer },
  { name: 'disc.bin', buffer: bin },
];
assert.equal(pairedBinName('disc.cue', picked.map((f) => f.name)), 'disc.bin');
assert.equal(pairedBinName('disc.bin', picked.map((f) => f.name)), undefined);
const files = picked.map((f) => ({ name: f.name, arrayBuffer: async () => f.buffer }));
const wiring = await collectImportSiblings('disc.bin', files);
assert.deepEqual([...wiring.siblings.keys()], ['disc.cue']);
assert.equal(new TextDecoder().decode(wiring.siblings.get('disc.cue')), CUE);
assert.equal(wiring.binWithCue, true);
const wiredPreset = await parseUniversalSamplerCapped('disc.bin', bin, wiring.siblings);
assert.equal(wiredPreset.presetName, 'FION');

// 6. Only a .bin takes the sheet: another primary keeps its map empty, and a
//    .bin whose cue does not match stays on the old path.
assert.equal((await collectImportSiblings('disc.sf2', files)).binWithCue, false);
assert.equal((await collectImportSiblings('disc.sf2', files)).siblings.size, 0);
assert.equal((await collectImportSiblings('other.bin', files)).binWithCue, false);

console.log('=== ALL AKAI BIN+CUE PAIRING CHECKS PASSED ===');
