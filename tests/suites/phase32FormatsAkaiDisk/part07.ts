// ── phase32FormatsAkaiDisk / part07 — 16. TAGS alone is not proof · 17. volume type is one byte · 18. a corrupted checksum stops partition traversal ──

import assert from 'node:assert/strict';
import {
  identifyAkaiDisk,
  isAkaiPartitionHeaderAt,
  listAkaiDiskPrograms,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { createMockS1000Disk, test } from './kit.ts';

const S3000_TAG_OFFSET = 0x4600; // 17920
const SECOND_PARTITION = 8 * 0x2000;

function withS3000Tag(disk: Uint8Array): Uint8Array {
  disk.set(new TextEncoder().encode('TAGS'), S3000_TAG_OFFSET);
  return disk;
}

export async function runPart07(): Promise<void> {
  await test('16. identifyAkaiDisk requires AKAI_SIG and the 0xC6 echo; the TAGS tag only breaks the tie', async () => {
    // A validated partition plus the S3000 tag is an S3000.
    const tagged = withS3000Tag(createMockS1000Disk());
    assert.equal(isAkaiPartitionHeaderAt(tagged), true);
    assert.equal(identifyAkaiDisk(tagged), 's3000');

    // Same tag, but the 8-byte signature was wiped.
    const noSignature = withS3000Tag(createMockS1000Disk());
    noSignature.fill(0, 4, 12);
    assert.equal(isAkaiPartitionHeaderAt(noSignature), false);
    assert.equal(identifyAkaiDisk(noSignature), 'none');

    // Same tag, valid signature, checksum at 0xC6 does not echo the size.
    const badEcho = withS3000Tag(createMockS1000Disk());
    new DataView(badEcho.buffer).setUint16(0xc6, 0x1234, true);
    assert.equal(isAkaiPartitionHeaderAt(badEcho), false);
    assert.equal(identifyAkaiDisk(badEcho), 'none');

    // A stray TAGS tag in a non-Akai file must not be enough either.
    const strayTag = new Uint8Array(0x5000);
    withS3000Tag(strayTag);
    assert.equal(identifyAkaiDisk(strayTag), 'none');
  });

  await test('17. the volume type is read from byte +12 and byte +13 is never its high half', async () => {
    const s3000Volume = createMockS1000Disk();
    s3000Volume[0xca + 12] = 3;
    s3000Volume[0xca + 13] = 0xff; // unrelated byte next to the type
    assert.equal(identifyAkaiDisk(s3000Volume), 's3000');

    // 0xff03 as a u16 is not a volume type, so a folded read would lose the
    // S3000 volume; reading +12 alone keeps it.
    const noVolume = createMockS1000Disk();
    noVolume[0xca + 12] = 0;
    noVolume[0xca + 13] = 7; // would become 0x0700 if read as a u16
    assert.equal(identifyAkaiDisk(noVolume), 's1000');
    const listed = listAkaiDiskPrograms(noVolume);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].name, 'BASS'); // partition A has no volume; B still lists
  });

  await test('18. a corrupted partition checksum ends traversal instead of decoding garbage', async () => {
    const disk = createMockS1000Disk();
    assert.equal(listAkaiDiskPrograms(disk).length, 2);

    const corrupted = disk.slice();
    new DataView(corrupted.buffer).setUint16(SECOND_PARTITION + 0xc6, 0, true);

    assert.equal(isAkaiPartitionHeaderAt(corrupted, SECOND_PARTITION), false);
    assert.equal(identifyAkaiDisk(corrupted), 's1000');
    const programs = listAkaiDiskPrograms(corrupted);
    assert.equal(programs.length, 1);
    assert.equal(programs[0].name, 'FION');
  });
}
