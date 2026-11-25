// ── Phase 3 suite / part01 — PKZIP round-trip y convenciones de nombre ──

import { createZipArchive, parseZipArchive } from '@abdsynths/shared/formats/neuron';
import { parseSampleFilenameByName } from '../../../src/core/sampleNaming.ts';
import { assert } from './kit.ts';

export function runPart01(): void {
  // 1. Test PKZIP Writer & Reader Round-Trip
  console.log('1. Testing PKZIP writer & reader round-trip (`ZipArchive.ts`)...');
  const payloadA = new TextEncoder().encode('Hello Hartmann Neuron MODELmaker!\n');
  const payloadB = new Uint8Array(256);
  for (let i = 0; i < payloadB.length; i++) payloadB[i] = (i * 73 + 19) & 0xff;

  const zipBytes = createZipArchive([
    { path: 'Models/001.model/MName', data: payloadA },
    { path: 'Models/001.model/000001.scape', data: payloadB },
  ]);
  assert(zipBytes[0] === 0x50 && zipBytes[1] === 0x4b, 'ZIP must start with PK magic');

  const extracted = parseZipArchive(zipBytes);
  assert(extracted.length === 2, `Expected 2 extracted entries, got ${extracted.length}`);
  assert(extracted[0].path === 'Models/001.model/MName', `Unexpected path[0]: ${extracted[0].path}`);
  assert(
    new TextDecoder().decode(extracted[0].data) === 'Hello Hartmann Neuron MODELmaker!\n',
    'Extracted text payload mismatch'
  );
  assert(extracted[1].data.byteLength === 256, 'Extracted binary payload length mismatch');
  for (let i = 0; i < 256; i++) {
    assert(extracted[1].data[i] === payloadB[i], `Byte mismatch at index ${i}`);
  }
  console.log('   -> PKZIP store + CRC-32 round-trip verified.');

  // 2. Test `parseSampleFilenameByName` (Hartmann manual Section 4.1 conventions)
  console.log('2. Testing `parseSampleFilenameByName` (Hartmann `name_rootkey_lowkey[_v1|_v2]` & `_high`)...');
  const p1 = parseSampleFilenameByName('Flute_72_68.aif');
  assert(p1.rootKey === 72 && p1.lowKey === 68 && !p1.isHighVelocity, `Flute_72_68 failed: ${JSON.stringify(p1)}`);

  const p2 = parseSampleFilenameByName('Flute_72_68_v1.aif');
  assert(p2.rootKey === 72 && p2.lowKey === 68 && !p2.isHighVelocity, `Flute_72_68_v1 failed: ${JSON.stringify(p2)}`);

  const p3 = parseSampleFilenameByName('Flute_72_68_v2.aif');
  assert(p3.rootKey === 72 && p3.lowKey === 68 && p3.isHighVelocity, `Flute_72_68_v2 failed: ${JSON.stringify(p3)}`);

  const p4 = parseSampleFilenameByName('12 String Gtr-A2.aif');
  assert(p4.rootKey === 45 && !p4.isHighVelocity, `12 String Gtr-A2 failed: ${JSON.stringify(p4)}`);

  const p5 = parseSampleFilenameByName('12 String Gtr-A2_high.aif');
  assert(p5.rootKey === 45 && p5.isHighVelocity, `12 String Gtr-A2_high failed: ${JSON.stringify(p5)}`);
  console.log('   -> Filename conventions verified.');
}
