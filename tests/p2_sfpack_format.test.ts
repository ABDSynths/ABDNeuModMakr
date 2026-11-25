// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack native decoder tests
// The versioned fixtures live in tests/fixtures/sfpack and were written by the
// original SFPACK.EXE; the `.ref.sf2` files are that binary's own extraction.
// tools/sfpack-re/samples stays as a fallback for the local research archives.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  decodeSfPack,
  decompressSfPack,
  isSfPackBuffer,
  isSfPackPasswordRequired,
  isSfPackWrongPassword,
  parseSfPackHeader,
} from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/sfpackDecoder.ts';
import { passwordCheck, passwordKey } from '../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/crypto.ts';
import {
  listZipSamplerPrograms,
  parseUniversalSampler,
} from '../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSamplerParsers.ts';

const FIXTURES = path.join('tests', 'fixtures', 'sfpack');
const SAMPLES = path.join('tools', 'sfpack-re', 'samples');
const PASSWORD = 'Mu\u00f1oz-\u00ff-2026-clave';

/** Versioned fixture first, then the ignored local research archive. */
function fixture(name: string): Uint8Array | null {
  for (const dir of [FIXTURES, SAMPLES]) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return new Uint8Array(fs.readFileSync(file));
  }
  return null;
}

function ascii(bytes: Uint8Array, at: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + length));
}

function frameCount(bytes: Uint8Array): number {
  return decodeSfPack(bytes.buffer).samples.reduce((total, sample) => total + sample.length, 0);
}

console.log('=== Starting SFPack native decoder tests ===');

// 1. Magic detection and header rejection.
assert.equal(isSfPackBuffer(new ArrayBuffer(0)), false, 'empty buffer is not SFPack');
assert.equal(isSfPackBuffer(new Uint8Array([0x53, 0x46, 0x50]).buffer), false, 'short magic rejected');
const riff = new Uint8Array(16);
riff.set([0x52, 0x49, 0x46, 0x46]);
assert.equal(isSfPackBuffer(riff.buffer), false, 'RIFF is not SFPack');
assert.equal(isSfPackBuffer(new Uint8Array([0x53, 0x46, 0x50, 0x4b, 0, 0, 0, 0]).buffer), true);
assert.throws(() => parseSfPackHeader(riff.buffer), /not a SFPack archive/);

// 2. Password key and check word, measured against the original binary.
assert.equal(passwordKey('sfpack-re'), 0x135d0d8a);
assert.equal(passwordCheck('sfpack-re'), 0x16fe0303);
assert.equal(passwordKey('\u20ac'), 0x53, 'EURO hashes as its low byte 0xAC');
assert.notEqual(passwordKey('\u20ac'), passwordKey('\u0080'), 'no Windows-1252 transcoding');
assert.equal(passwordKey(''), 0);
assert.equal(passwordCheck(''), 0x3d2713ee);
console.log('[OK] 1-2. Magic detection and password key/check measurements');

// 3. Byte-exact reconstruction against the binary's own extraction.
const plain = fixture('t_ramp.sfpack');
const plainReference = fixture('t_ramp.ref.sf2');
if (plain && plainReference) {
  const header = parseSfPackHeader(plain.buffer);
  const sf2 = decompressSfPack(plain.buffer);
  assert.equal(ascii(sf2, 0, 4), 'RIFF');
  assert.equal(ascii(sf2, 8, 4), 'sfbk');
  assert.deepEqual(Buffer.from(sf2), Buffer.from(plainReference), 'rebuild must match the extraction');
  const lost = header.originalSize - sf2.length;
  const frames = frameCount(plain);
  assert.ok(lost >= 0 && lost <= 2 * frames && lost % 2 === 0, `unexpected size delta ${lost}`);
  console.log(`[OK] 3. t_ramp.sfpack -> ${sf2.length} bytes, byte identical to the extraction`);
} else {
  console.log('[SKIP] 3. t_ramp.sfpack / t_ramp.ref.sf2 not present');
}

// 4. Password branch: rejection without/with a wrong password, acceptance with
//    the measured one, and the same byte-exact reconstruction.
const encrypted = fixture('t_ramp_enc.sfpack');
const encryptedReference = fixture('t_ramp_enc.ref.sf2');
if (encrypted && encryptedReference) {
  const header = parseSfPackHeader(encrypted.buffer);
  assert.ok((header.flags & 0x0004) !== 0, 'fixture must be password protected');
  assert.throws(() => decompressSfPack(encrypted.buffer), /password required/);
  assert.throws(() => decompressSfPack(encrypted.buffer, 'not-the-password'), /wrong password/);
  assert.throws(() => decompressSfPack(encrypted.buffer, ''), /wrong password/);
  const sf2 = decompressSfPack(encrypted.buffer, PASSWORD);
  assert.deepEqual(Buffer.from(sf2), Buffer.from(encryptedReference), 'encrypted rebuild must match');
  console.log(`[OK] 4. encrypted archive rejects missing/wrong passwords, decodes ${sf2.length} bytes`);
} else {
  console.log('[SKIP] 4. t_ramp_enc.sfpack / t_ramp_enc.ref.sf2 not present');
}

// 5. Structural checks over every other packed fixture, including t_big, which
//    exhausts the 4096-node symbol arena and forces the reset path.
for (const name of ['t_silence', 't_sine', 't_mixed', 't_noise', 't_big']) {
  const archive = fixture(`${name}.sfpack`);
  if (!archive) {
    console.log(`[SKIP] 5. ${name}.sfpack not present`);
    continue;
  }
  const header = parseSfPackHeader(archive.buffer);
  const sf2 = decompressSfPack(archive.buffer);
  assert.equal(ascii(sf2, 0, 4), 'RIFF');
  assert.equal(ascii(sf2, 8, 4), 'sfbk');
  const lost = header.originalSize - sf2.length;
  const frames = frameCount(archive);
  assert.ok(lost >= 0 && lost <= 2 * frames && lost % 2 === 0, `${name}: unexpected size delta ${lost}`);
  console.log(`[OK] 5. ${name}.sfpack: ${archive.length} -> ${sf2.length} bytes (originalSize ${header.originalSize})`);
}

// 6. Universal pipeline: the .sfpack is unwrapped into the .sf2 parser and the
//    container listing reports it as a soundfont. The synthetic fixtures carry
//    no preset, so this asserts the wiring rather than a zone count.
if (plain) {
  const buffer = plain.buffer.slice(0) as ArrayBuffer;
  const preset = await parseUniversalSampler('t_ramp.sfpack', buffer);
  assert.equal(preset.format, 'sf2', 'sfpack must reach the sf2 pipeline');
  const programs = await listZipSamplerPrograms('t_ramp.sfpack', buffer);
  assert.ok(programs.length > 0, 'listing must report the unwrapped soundfont');
  assert.match(programs[0].detail ?? '', /^SFPack -> /);
  console.log(`[OK] 6. parseUniversalSampler -> ${preset.format}; listing: ${programs[0].detail}`);
}

// 7. Encrypted archive through the universal pipeline: the password is the
//    trailing argument and the vendor's stable errors reach the caller, which
//    is what lets the import UI ask for it instead of failing outright.
if (encrypted) {
  const buffer = encrypted.buffer.slice(0) as ArrayBuffer;
  const missing = await parseUniversalSampler('t_ramp_enc.sfpack', buffer).then(
    () => null,
    (error: unknown) => error
  );
  assert.ok(isSfPackPasswordRequired(missing), 'pipeline must surface the missing password');
  const wrong = await parseUniversalSampler(
    't_ramp_enc.sfpack',
    buffer,
    undefined,
    undefined,
    undefined,
    'not-the-password'
  ).then(
    () => null,
    (error: unknown) => error
  );
  assert.ok(isSfPackWrongPassword(wrong), 'pipeline must surface a wrong password');
  const unlocked = await parseUniversalSampler(
    't_ramp_enc.sfpack',
    buffer,
    undefined,
    undefined,
    undefined,
    PASSWORD
  );
  assert.equal(unlocked.format, 'sf2', 'the supplied password must reach the sf2 pipeline');
  // The capped gate forwards the vendor's trailing positionals, so the password
  // must be the last one after zipEntries, decodedWav and programPath.
  const capped = await parseUniversalSamplerCapped(
    't_ramp_enc.sfpack',
    buffer,
    undefined,
    undefined,
    undefined,
    PASSWORD
  );
  assert.equal(capped.format, 'sf2', 'parseUniversalSamplerCapped must forward the password');
  console.log(`[OK] 7. encrypted .sfpack: missing/wrong rejected, ${unlocked.format} with the password`);
}

// 8. UI wiring: the import flow prompts for the password and forwards it.
const retry = fs.readFileSync(path.join('src', 'ui', 'import', 'sfPackPassword.ts'), 'utf8');
assert.match(retry, /promptDialog\(/, 'the password prompt is missing');
assert.match(retry, /isSfPackPasswordRequired/, 'missing-password detection is missing');
assert.match(retry, /inputType: 'password'/, 'the prompt must mask the password');
for (const file of [
  path.join('src', 'app', 'import', 'universalSamplerImport.ts'),
  path.join('src', 'ui', 'import', 'universal', 'fileSelection.ts'),
]) {
  assert.match(fs.readFileSync(file, 'utf8'), /withSfPackPassword\(/, `${file} must use the password retry`);
}
console.log('[OK] 8. import UI prompts for the .sfpack password and retries');

console.log('=== All SFPack decoder tests passed ===');
