// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack size gates and mutational fuzz
// The container stores rawSize and originalSize as u32 and nothing compared
// them with the coded bytes, so a tiny archive could ask for GiB; the AVC also
// grew one silent block at a time with no cap. Both are now bounded by the
// payload, and this suite proves a mutated header throws (or decodes a small
// result) in milliseconds instead of reserving memory.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { decodeSfPack } from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/sfpackDecoder.ts';
import { AvcDecoder } from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/avcDecoder.ts';

const FIXTURE = path.join('tests', 'fixtures', 'sfpack', 't_ramp.sfpack');
const base = new Uint8Array(fs.readFileSync(FIXTURE));
/** Hang guard: a 2 817-byte archive decodes in a few ms; anything near this is a loop. */
const CASE_BUDGET_MS = 250;

function u32(bytes: Uint8Array, at: number): number {
  return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
}

function putU32(bytes: Uint8Array, at: number, value: number): void {
  for (let i = 0; i < 4; i++) bytes[at + i] = (value >>> (i * 8)) & 0xff;
}

/** Offset of every INFO/pdta [u32 rawSize], walking the blocks like the decoder. */
function rawSizeOffsets(bytes: Uint8Array): number[] {
  const offsets: number[] = [];
  let pos = 16;
  for (;;) {
    if (pos + 12 > bytes.length) return offsets;
    const id = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (id !== 'INFO' && id !== 'pdta') return offsets;
    offsets.push(pos + 8);
    pos += 4 + u32(bytes, pos);
  }
}

/** Decode one mutant under the time and size budgets; returns its error, if any. */
function attempt(bytes: Uint8Array, label: string): unknown {
  const started = performance.now();
  let pcmBytes = 0;
  let error: unknown = null;
  try {
    for (const pcm of decodeSfPack(bytes.buffer).samples) pcmBytes += pcm.length * 2;
  } catch (caught) {
    error = caught;
  }
  const elapsed = performance.now() - started;
  assert.ok(elapsed < CASE_BUDGET_MS, `${label}: ${elapsed.toFixed(1)}ms over the ${CASE_BUDGET_MS}ms budget`);
  assert.ok(pcmBytes <= bytes.length * 8192, `${label}: decoded ${pcmBytes} bytes from ${bytes.length}`);
  return error;
}

/** MSB-first word packing, the order WordBitReader consumes. */
function packBits(bits: number[]): Uint8Array {
  while (bits.length % 32 !== 0) bits.push(0);
  const out = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bits.length; i += 32) {
    let word = 0;
    for (let b = 0; b < 32; b++) word = (word << 1) | bits[i + b];
    for (let b = 0; b < 4; b++) out[i / 8 + b] = (word >>> (b * 8)) & 0xff;
  }
  return out;
}

/** Header (block 1024, order 3, seed 0) followed by `blocks` silent blocks. */
function silentBomb(blocks: number): Uint8Array {
  const bits: number[] = [];
  const put = (value: number, width: number): void => {
    for (let i = width - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  const rice = (value: number, k: number): void => {
    for (let i = 0; i < Math.floor(value / 2 ** k); i++) bits.push(0);
    bits.push(1);
    put(value % 2 ** k, k);
  };
  rice(2, 2);
  rice(1024, 2); // blockLen
  rice(0, 2);
  rice(3, 0); // order 3
  rice(0, 2);
  rice(0, 0); // seed 0
  for (let i = 0; i < blocks; i++) rice(7, 2); // silent block: 1 024 frames for 4 bits
  rice(9, 2); // end of stream
  return packBits(bits);
}

console.log('=== SFPack size gates and mutational fuzz ===');

// 1. Declared sizes must be backed by coded bytes, never trusted.
const headerBomb = base.slice();
putU32(headerBomb, 8, 0xffffffff); // originalSize
assert.match(
  String(attempt(headerBomb, 'originalSize')),
  /original size exceeds the expansion budget/,
  'a 2.8 KB archive may not claim a 4 GiB original size'
);
const blocks = rawSizeOffsets(base);
assert.equal(blocks.length, 2, 'the fixture must carry INFO and pdta');
for (const at of blocks) {
  const mutant = base.slice();
  putU32(mutant, at, 0xffffffff); // rawSize
  assert.match(
    String(attempt(mutant, `rawSize@${at}`)),
    /metadata size exceeds the expansion budget/,
    'metadata may not expand past the coded block'
  );
}
console.log(`[OK] 1. originalSize and rawSize are bounded by the coded payload (${blocks.length} blocks)`);

// 2. Silent AVC blocks decode inside the budget and stop at its edge.
const bomb = silentBomb(64);
const pcm = new AvcDecoder(bomb).decode(64 * 1024);
assert.equal(pcm.length, 64 * 1024, 'silent blocks must still decode inside the budget');
assert.ok(pcm.every((value) => value === pcm[0]), 'a silent block adds no residual, so the output stays flat');
assert.throws(
  () => new AvcDecoder(bomb).decode(64 * 1024 - 1),
  /decoded audio exceeds the size budget/,
  'one frame past the budget must throw before growing the output'
);
console.log(`[OK] 2. AVC: ${bomb.length} B -> 2x${pcm.length} frames, one past the budget throws`);

// 3. Seeded mutational fuzz of the small fixture: flip bytes, truncate, or
//    splice a 0xFFFFFFFF size field, and demand a fast throw or a small result.
let seed = 0x5f3759df;
const rand = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
};
const MUTANTS = 200;
let rejected = 0;
const startedAll = performance.now();
for (let i = 0; i < MUTANTS; i++) {
  let mutant = base.slice();
  for (let f = 0, flips = 1 + Math.floor(rand() * 4); f < flips; f++) {
    mutant[Math.floor(rand() * mutant.length)] ^= 1 << Math.floor(rand() * 8);
  }
  const roll = rand();
  if (roll < 0.1) {
    mutant = mutant.slice(0, 16 + Math.floor(rand() * (mutant.length - 16)));
  } else if (roll < 0.2) {
    putU32(mutant, Math.floor(rand() * (mutant.length - 4)), 0xffffffff);
  }
  if (attempt(mutant, `mutant ${i}`) !== null) rejected += 1;
}
const elapsedAll = performance.now() - startedAll;
assert.ok(elapsedAll < MUTANTS * CASE_BUDGET_MS, `fuzz took ${elapsedAll.toFixed(0)}ms`);
assert.ok(rejected > 0, 'the fuzz must reach the rejection paths');
console.log(
  `[OK] 3. ${MUTANTS} mutants: ${rejected} rejected, ${elapsedAll.toFixed(0)}ms total, ${CASE_BUDGET_MS}ms each at most`
);

console.log('=== All SFPack size gate and fuzz checks passed ===');
