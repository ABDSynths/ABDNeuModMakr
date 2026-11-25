// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — sfArk Decompressor & Parser Unit Tests
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSfArkBuffer, decompressSfArk } from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfark/sfarkDecoder.ts';
import { parseUniversalSampler } from '../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';

console.log('=== Starting sfArk Decompression & Format Tests ===');

// 1. Signature identification
const dummy = new Uint8Array(64);
assert.equal(isSfArkBuffer(dummy), false, 'Zero buffer should not be detected as sfArk');

// Put sfArk signature at offset 26
dummy[26] = 0x73; // 's'
dummy[27] = 0x66; // 'f'
dummy[28] = 0x41; // 'A'
dummy[29] = 0x72; // 'r'
dummy[30] = 0x6b; // 'k'
assert.equal(isSfArkBuffer(dummy), true, 'Valid sfArk signature at offset 26 must be detected');

// Test rejection of short buffers
assert.equal(isSfArkBuffer(new Uint8Array(10)), false, 'Buffer shorter than 32 bytes rejected');

// 2. Error handling on invalid data
await assert.rejects(
  async () => {
    await decompressSfArk(new Uint8Array(16));
  },
  { message: 'Not a valid sfArk archive' }
);

// 3. Real sfArk decompression test (if fixture present in TEMP)
const tmpFixture = path.join(os.tmpdir(), '02TimGM6mb.sfArk');
if (fs.existsSync(tmpFixture)) {
  console.log('[*] Testing real decompression of 02TimGM6mb.sfArk...');
  const sfarkBytes = fs.readFileSync(tmpFixture);
  assert.equal(isSfArkBuffer(sfarkBytes), true, 'Real 02TimGM6mb.sfArk must be identified');

  const sf2Bytes = await decompressSfArk(sfarkBytes);
  assert.equal(sf2Bytes.length, 5994284, 'Decompressed SF2 length must match expected size exactly');

  // Verify RIFF header
  const riff = Buffer.from(sf2Bytes.buffer, sf2Bytes.byteOffset, 4).toString('ascii');
  const sfbk = Buffer.from(sf2Bytes.buffer, sf2Bytes.byteOffset + 8, 4).toString('ascii');
  assert.equal(riff, 'RIFF', 'Output must be a valid RIFF file');
  assert.equal(sfbk, 'sfbk', 'Output must be a valid SoundFont 2 (sfbk) bank');

  // 4. Test universal parser integration
  console.log('[*] Testing parseUniversalSampler with .sfark...');
  const preset = await parseUniversalSampler('02TimGM6mb.sfark', sfarkBytes.buffer);
  assert.ok(preset.presetName, 'Preset name must be extracted');
  assert.ok(preset.regions.length > 0, 'Preset must have imported regions');
  assert.ok(preset.audioBuffers.size > 0, 'Audio buffers must be populated from decompressed SF2');
  console.log(`[OK] Decompressed and parsed preset: ${preset.presetName} (${preset.regions.length} zones, ${preset.audioBuffers.size} audio buffers)`);
} else {
  console.log('[SKIP] 02TimGM6mb.sfArk fixture not present in temp; basic checks verified.');
}

console.log('=== All sfArk Format Tests Passed ===');
