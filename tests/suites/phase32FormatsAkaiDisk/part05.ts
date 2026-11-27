// ── phase32FormatsAkaiDisk / part05 — 10. S3000 sample header is 192 bytes, not 150 ──

import assert from 'node:assert/strict';
import { identifyAkaiDisk, parseAkaiDiskProgram } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { createMockS1000Disk, test } from './kit.ts';

function toS3000(flat: Uint8Array): Uint8Array {
  const disk = flat.slice();
  disk[0xca + 12] = 3; // S3000 volume type
  const program = 2 * 8192;
  disk.copyWithin(program + 192, program + 150, program + 150 + 150);
  const sample = 3 * 8192;
  disk.copyWithin(sample + 192, sample + 150, sample + 150 + 200);
  return disk;
}

function wavDataOffset(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    if (id === 'data') return offset + 8;
    offset += 8 + size + (size & 1);
  }
  return -1;
}

export async function runPart05(): Promise<void> {
  await test('10. S3000 sample headers are 192 bytes and audio starts after the full header', async () => {
    const disk = toS3000(createMockS1000Disk());
    assert.equal(identifyAkaiDisk(disk), 's3000');

    const parsed = await parseAkaiDiskProgram(disk, '0:0:0');
    assert.equal(parsed.presetName, 'FION');
    assert.equal(parsed.regions[0].sampleName, 'SAMP');

    const wav = parsed.audioBuffers.get('SAMP');
    assert.ok(wav);
    const data = wavDataOffset(new Uint8Array(wav));
    assert.ok(data > 0);
    const view = new DataView(wav);
    // Sample 25 of the fixture is sin(pi/2) * 20000. Reading at +150 would
    // land in header padding instead.
    assert.ok(Math.abs(view.getInt16(data + 25 * 2, true)) > 10000);
  });
}
