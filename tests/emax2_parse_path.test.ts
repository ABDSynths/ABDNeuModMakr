// ABDNeuModMakr — End-to-end: Emax II intake through parseUniversalSamplerCapped.
//
// The parse path (src/core/import/rawSampler/parse.ts) detects an Emax II
// bank, builds the SFZ + WAV bundle, and re-parses it through the same
// capped path. This test exercises that wiring directly, including the
// detectionOverride reuse (no double scan).
import assert from 'node:assert/strict';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSampler/parse.ts';
import { detectEmax2Bank, EMAX_SIGNATURE, EMAX_PARAM_BYTES, EMAX_BANK_BYTES } from '../src/formats/Emax2Detector.ts';
import { buildEmax2ImportBundle } from '../src/core/import/emax2Import.ts';

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}
function writeSampleDirEntry(view: DataView, offset: number, start: number, end: number, loopStart: number, loopEnd: number, flags: number, rateIndex: number): void {
  view.setUint32(offset + 4, start, true);
  view.setUint32(offset + 8, end, true);
  view.setUint32(offset + 12, loopStart, true);
  view.setUint32(offset + 16, loopEnd, true);
  view.setUint32(offset + 20, start, true);
  view.setUint32(offset + 24, end, true);
  view.setUint8(offset + 28, flags);
  view.setUint8(offset + 29, rateIndex);
}
function makeEmax2Bank(): ArrayBuffer {
  const prefix = EMAX_SIGNATURE.length;
  const data = new Uint8Array(prefix + EMAX_BANK_BYTES);
  const view = new DataView(data.buffer);
  const base = prefix;
  writeAscii(view, 0, EMAX_SIGNATURE);
  const FIRST_PRESET_CPU = 0x81ac;
  for (let i = 0; i < 100; i++) view.setUint16(base + i * 2, FIRST_PRESET_CPU + i, true);
  const rec = base + 0x1ac;
  writeAscii(view, rec, 'Test Piano');
  view.setUint8(rec + 0x23, 2);
  for (let k = 0; k < 88; k++) view.setUint8(rec + 0x24 + k, k < 40 ? 0 : k < 80 ? 1 : 0xff);
  const voiceTable = rec + 0x7c;
  view.setUint8(voiceTable + 0, 0x00); view.setUint8(voiceTable + 2, 0); view.setUint8(voiceTable + 3, 0xff);
  view.setUint8(voiceTable + 4, 0x00); view.setUint8(voiceTable + 6, 1); view.setUint8(voiceTable + 7, 0xff);
  const voices = voiceTable + 8;
  view.setUint8(voices + 12, 60); view.setUint8(voices + 13, 0);
  view.setUint8(voices + 32 + 12, 48); view.setUint8(voices + 32 + 13, 1);
  view.setUint16(base + 0xc8, 0x8270, true); view.setUint16(base + 0xca, 0, true);
  view.setUint32(base + 0xcc, 1, true); view.setUint32(base + 0xd0, 0, true);
  for (let i = 0; i < 51; i++) view.setUint32(base + 0xd4 + i * 4, 0x100000, true);
  view.setUint32(base + 0x1a0, 0xefc0, true);
  view.setUint32(base + 0x1a4, 0xefe0, true);
  view.setUint32(base + 0x1a8, 64, true);
  writeSampleDirEntry(view, base + 0x6fe0, 0, 16, 4, 14, 0x01, 7);
  writeSampleDirEntry(view, base + 0x6fc0, 16, 32, 16, 30, 0x00, 4);
  for (let i = 0; i < 32; i++) view.setInt16(base + EMAX_PARAM_BYTES + i * 2, (i + 1) * 1000, true);
  return data.buffer;
}

console.log('=== Emax II parse path end-to-end ===');

const bank = makeEmax2Bank();
const detection = detectEmax2Bank(bank);
assert.ok(detection, 'bank must be detected');
assert.equal(detection.variant, 'emax2');
assert.equal(detection.pcmFormat, 'pcm16le');

// Direct bundle path uses detectionOverride (no double scan).
const bundle = buildEmax2ImportBundle(bank, 'Test.EM2', detection);
assert.equal(bundle.format, 'emax2_disk');
assert.ok(bundle.audioFiles.length >= 1);
assert.ok(bundle.sfzText.length > 0);

// Parse path: should detect + import through the same capped path.
const parsed = await parseUniversalSamplerCapped('Test.EM2', bank);
assert.ok(parsed, 'parse must return a preset');
assert.ok(parsed.regions.length >= 1, 'parse must yield regions');
assert.ok(parsed.audioBuffers.size >= 1, 'parse must yield audio buffers');
assert.equal(parsed.regions[0].rootKey, 81, 'first region root key');

console.log('  [OK] Emax II bank parses end-to-end through parseUniversalSamplerCapped');
console.log('=== EMAX II PARSE PATH END-TO-END PASSED ===');