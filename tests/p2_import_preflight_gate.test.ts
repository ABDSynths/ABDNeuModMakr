// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Pre-decompression import preflight gate
// Type/size come from metadata + a 64-byte header; encrypted SFPack is
// detected from its 16-byte header without touching the rest of the file.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import {
  IMPORT_PREFLIGHT_MAX_BYTES,
  preflightImportFile,
} from '../src/core/import/preflightGate.ts';
import {
  CONTAINER_EXTENSIONS,
  KNOWN_IMPORT_EXTENSIONS,
  PROGRAM_FILE_EXTENSIONS,
  TEXT_DEFINITION_EXTENSIONS,
  UNIVERSAL_SAMPLER_EXTENSIONS,
} from '../src/core/import/importFileTypes.ts';

function header(bytes: number[], length = 64): ArrayBuffer {
  const out = new Uint8Array(length);
  out.set(bytes);
  return out.buffer;
}

function sfpack(flags: number): ArrayBuffer {
  return header([0x53, 0x46, 0x50, 0x4b, 0x00, 0x01, flags & 0xff, (flags >> 8) & 0xff]);
}

const riff = (form: string): ArrayBuffer =>
  header([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, ...[...form].map((c) => c.charCodeAt(0))]);
const zip = header([0x50, 0x4b, 0x03, 0x04]);
const gzip = header([0x1f, 0x8b, 0x08]);

// 1. Metadata-only rejections: empty and oversized never reach the decoder.
const empty = preflightImportFile({ name: 'empty.sf2', size: 0, header: riff('sfbk') });
assert.equal(empty.ok, false);
if (!empty.ok) {
  assert.equal(empty.code, 'empty');
  assert.ok(empty.hint.length > 0);
}
const huge = preflightImportFile({
  name: 'huge.bin',
  size: 2 * 1024 * 1024 * 1024,
  header: new Uint8Array(64).buffer,
});
assert.equal(huge.ok, false);
if (!huge.ok) {
  assert.equal(huge.code, 'too-large');
  assert.match(huge.message, /GB|1024|MB/i);
  assert.ok(huge.hint.length > 0);
}

// 2. Encrypted SFPack is flagged from the 16-byte header alone.
const encrypted = preflightImportFile({ name: 'preset.sfpack', size: 5_000_000, header: sfpack(0x4) });
assert.deepEqual(encrypted, { ok: true, kind: 'sfpack', encryptedSfPack: true });
const plain = preflightImportFile({ name: 'preset.sfpack', size: 5_000_000, header: sfpack(0x1) });
assert.deepEqual(plain, { ok: true, kind: 'sfpack', encryptedSfPack: false });
const detectedByMagic = preflightImportFile({ name: 'renamed.bin', size: 900, header: sfpack(0) });
assert.equal(detectedByMagic.ok && detectedByMagic.kind, 'sfpack');

// 3. Corrupt/mismatched headers fail with an actionable message.
const truncated = preflightImportFile({ name: 'short.sfpack', size: 10, header: header([0x53, 0x46, 0x50, 0x4b], 10) });
assert.equal(truncated.ok, false);
if (!truncated.ok) {
  assert.equal(truncated.code, 'corrupt');
  assert.match(truncated.message, /16/);
}
const sfpackNamedZip = preflightImportFile({ name: 'fake.sfpack', size: 100, header: zip });
assert.equal(sfpackNamedZip.ok, false);
if (!sfpackNamedZip.ok) {
  assert.equal(sfpackNamedZip.code, 'mismatch');
  assert.match(sfpackNamedZip.hint, /rename|re-export/i);
}
const fakeZip = preflightImportFile({ name: 'fake.zip', size: 100, header: riff('WAVE') });
assert.equal(fakeZip.ok, false);
if (!fakeZip.ok) assert.equal(fakeZip.code, 'mismatch');

// 4. SoundFont and audio signatures are checked against their containers.
const sf2 = preflightImportFile({ name: 'piano.sf2', size: 12_000_000, header: riff('sfbk') });
assert.deepEqual(sf2, { ok: true, kind: 'sf2', encryptedSfPack: false });
const sf3 = preflightImportFile({ name: 'piano.sf3', size: 12_000_000, header: riff('sfbk') });
assert.equal(sf3.ok, true);
const badSf2 = preflightImportFile({ name: 'broken.sf2', size: 12_000_000, header: riff('WAVE') });
assert.equal(badSf2.ok, false);
if (!badSf2.ok) assert.equal(badSf2.code, 'mismatch');
const wav = preflightImportFile({ name: 'kick.wav', size: 400_000, header: riff('WAVE') });
assert.deepEqual(wav, { ok: true, kind: 'audio', encryptedSfPack: false });

// 5. Archives, gzip and text definitions pass without inflating anything.
const archive = preflightImportFile({ name: 'bank.zip', size: 80_000_000, header: zip });
assert.deepEqual(archive, { ok: true, kind: 'archive', encryptedSfPack: false });
const gz = preflightImportFile({ name: 'patch.xpm.gz', size: 2_000, header: gzip });
assert.deepEqual(gz, { ok: true, kind: 'gzip', encryptedSfPack: false });
const text = preflightImportFile({
  name: 'kit.sfz',
  size: 2_000,
  header: header([...'<group> sample=kit.wav </group>'].map((c) => c.charCodeAt(0))),
});
assert.equal(text.ok && text.kind, 'text');

// 6. Large-but-known disk images pass on the header; only the header is read.
const disk = preflightImportFile({
  name: 'disc.bin',
  size: 500 * 1024 * 1024,
  header: new Uint8Array(64).buffer,
});
assert.deepEqual(disk, { ok: true, kind: 'disk', encryptedSfPack: false });
assert.ok(500 * 1024 * 1024 < IMPORT_PREFLIGHT_MAX_BYTES);

// 7. Unknown binary extensions are refused before any decode attempt.
const unknown = preflightImportFile({
  name: 'mystery.xyz',
  size: 1_000,
  header: new Uint8Array(64).buffer,
});
assert.equal(unknown.ok, false);
if (!unknown.ok) {
  assert.equal(unknown.code, 'unsupported');
  assert.match(unknown.message, /xyz/);
  assert.match(unknown.hint, /sf2|sfpack|zip/i);
}

// 8. Folder/mixed mode is lenient about unknown types (classification decides)
//    but keeps every hard failure, so nothing is read before validation.
const sphere = preflightImportFile(
  { name: '000001.sphere', size: 5_000, header: new Uint8Array(64).buffer },
  { strict: false }
);
assert.deepEqual(sphere, { ok: true, kind: 'binary', encryptedSfPack: false });
// `.sphere` ya está en la lista compartida de contenedores: el estricto lo
// conoce (antes vivía duplicado solo en el preflight).
const strictSphere = preflightImportFile({
  name: '000001.sphere',
  size: 5_000,
  header: new Uint8Array(64).buffer,
});
assert.equal(strictSphere.ok && strictSphere.kind, 'binary');
const strictUnknown = preflightImportFile({
  name: '000001.zzz',
  size: 5_000,
  header: new Uint8Array(64).buffer,
});
assert.equal(strictUnknown.ok, false);
const lenientOversize = preflightImportFile(
  { name: 'huge.bin', size: 2 * 1024 * 1024 * 1024, header: new Uint8Array(64).buffer },
  { strict: false }
);
assert.equal(lenientOversize.ok, false);
const lenientTruncated = preflightImportFile(
  { name: 'short.sfpack', size: 10, header: header([0x53, 0x46, 0x50, 0x4b], 10) },
  { strict: false }
);
assert.equal(lenientTruncated.ok, false);
if (!lenientTruncated.ok) assert.equal(lenientTruncated.code, 'corrupt');

// 9. The gate consumes the shared lists: a format added to any of them is
//    already known here, with no second list to maintain by hand.
for (const ext of [
  ...CONTAINER_EXTENSIONS,
  ...UNIVERSAL_SAMPLER_EXTENSIONS,
  ...PROGRAM_FILE_EXTENSIONS,
  ...TEXT_DEFINITION_EXTENSIONS,
]) {
  assert.ok(KNOWN_IMPORT_EXTENSIONS.has(ext), `${ext} must be a known import extension`);
}
const containerOnly = preflightImportFile({
  name: 'bank.sbx',
  size: 1_000,
  header: new Uint8Array(64).buffer,
});
assert.equal(containerOnly.ok, true, '.sbx only exists in the universal sampler list');
const kontaktOnly = preflightImportFile({
  name: 'library.nkm',
  size: 1_000,
  header: new Uint8Array(64).buffer,
});
assert.equal(kontaktOnly.ok && kontaktOnly.kind, 'binary');

console.log('=== ALL IMPORT PREFLIGHT GATE CHECKS PASSED ===');
