// ─────────────────────────────────────────────────────────
// phase32FormatsAkaiDisk — synthetic Akai S1000 disk image
// ─────────────────────────────────────────────────────────

import { AKAI_BLOCK_SIZE } from '../../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';

const AKAI_PARTITION_SIGNATURE = [0x05, 0x0d, 0x0a, 0x1a, 0x0f, 0x27, 0x14, 0x34];

function stampPartition(disk: Uint8Array, view: DataView, offset: number, sizeBlocks: number): void {
  view.setUint16(offset, sizeBlocks, true);
  disk.set(AKAI_PARTITION_SIGNATURE, offset + 4);
  view.setUint16(offset + 0xc6, (sizeBlocks + 47573) & 0xffff, true);
  view.setUint16(offset + 0xc8, 47, true);
}

export function createMockS1000Disk(): Uint8Array {
  // Allocate 128 KB for synthetic image (16 blocks of 8192 bytes)
  const totalBlocks = 16;
  const disk = new Uint8Array(totalBlocks * AKAI_BLOCK_SIZE);
  const view = new DataView(disk.buffer);

  // Partition A starts at offset 0
  // Partition size in blocks: 8 blocks
  stampPartition(disk, view, 0, 8);

  // FAT offset at 0x70A: mark some blocks allocated
  view.setInt16(0x70a + 1 * 2, 0, true);
  view.setInt16(0x70a + 2 * 2, 0, true);

  // Root directory entries at 0xCA:
  // Volume 1 (S1000 type = 1, start block = 1)
  const vol1Pos = 0xca;
  const vol1Name = new Uint8Array([11, 12, 13, 10, 10, 10, 10, 10, 10, 10, 10, 10]); // "ABC" in Akai encoding
  disk.set(vol1Name, vol1Pos);
  disk[vol1Pos + 12] = 1; // type = S1000 (byte; +13 is a separate field)
  view.setInt16(vol1Pos + 14, 1, true); // start block = 1

  // Inside Volume 1 (Block 1):
  const vol1BlockOffset = 1 * AKAI_BLOCK_SIZE;

  // File 0: Program 'p' at Block 2
  const f0Pos = vol1BlockOffset;
  const f0Name = new Uint8Array([16, 19, 25, 24, 10, 10, 10, 10, 10, 10, 10, 10]); // "FION"
  disk.set(f0Name, f0Pos);
  disk[f0Pos + 16] = 'p'.charCodeAt(0);
  view.setInt16(f0Pos + 20, 2, true); // start block = 2

  // File 1: Sample 's' at Block 3
  const f1Pos = vol1BlockOffset + 24;
  const f1Name = new Uint8Array([29, 11, 23, 26, 10, 10, 10, 10, 10, 10, 10, 10]); // "SAMP"
  disk.set(f1Name, f1Pos);
  disk[f1Pos + 16] = 's'.charCodeAt(0);
  view.setInt16(f1Pos + 20, 3, true); // start block = 3

  // Inside Program (Block 2):
  const progOffset = 2 * AKAI_BLOCK_SIZE;
  disk[progOffset] = 1; // AKAI_PROGRAM_ID
  disk.set(f0Name, progOffset + 3);
  disk[progOffset + 15] = 0; // midiProgramNumber
  disk[progOffset + 16] = 0; // midiChannel
  disk[progOffset + 17] = 8; // polyphony
  disk[progOffset + 19] = 24; // lowKey
  disk[progOffset + 20] = 108; // highKey
  disk[progOffset + 21] = 0; // octaveShift
  disk[progOffset + 23] = 99; // stereoLevel
  view.setInt8(progOffset + 24, 0); // mixPan
  disk[progOffset + 25] = 99; // volume
  disk[progOffset + 39] = 2; // bendToPitch
  disk[progOffset + 42] = 1; // numberOfKeygroups = 1

  // Keygroup 1 at progOffset + 150:
  const kgOffset = progOffset + 150;
  disk[kgOffset] = 2; // AKAI_KEYGROUP_ID
  disk[kgOffset + 3] = 36; // lowKey = C2
  disk[kgOffset + 4] = 84; // highKey = C6
  view.setInt8(kgOffset + 5, 0); // tuneCents
  view.setInt8(kgOffset + 6, 0); // tuneSemitones
  disk[kgOffset + 7] = 99; // filter cutoff
  disk[kgOffset + 8] = 0; // keyToFilter

  // Amp Envelope (kgOffset + 12):
  disk[kgOffset + 12] = 20; // attack
  disk[kgOffset + 13] = 40; // decay
  disk[kgOffset + 14] = 80; // sustain
  disk[kgOffset + 15] = 30; // release

  // Zone 1 in Keygroup (kgOffset + 34):
  const zone1Offset = kgOffset + 34;
  disk.set(f1Name, zone1Offset); // sample name "SAMP"
  disk[zone1Offset + 12] = 1; // lowVel
  disk[zone1Offset + 13] = 127; // highVel
  view.setInt8(zone1Offset + 14, 0); // tuneCents
  view.setInt8(zone1Offset + 15, 0); // tuneSemi
  view.setInt8(zone1Offset + 16, 0); // loudness
  disk[zone1Offset + 19] = 0; // loopMode as sample

  // Inside Sample (Block 3):
  const smpOffset = 3 * AKAI_BLOCK_SIZE;
  disk[smpOffset] = 3; // AKAI_SAMPLE_ID
  disk[smpOffset + 1] = 1; // 44100 Hz
  disk[smpOffset + 2] = 60; // rootNote = C4
  disk.set(f1Name, smpOffset + 3);
  disk[smpOffset + 16] = 1; // activeLoops = 1
  disk[smpOffset + 17] = 1; // firstActiveLoop = 1
  disk[smpOffset + 19] = 1; // loopMode
  view.setInt32(smpOffset + 26, 100, true); // numberOfSamples = 100 words
  view.setInt32(smpOffset + 30, 0, true); // startMarker = 0
  view.setInt32(smpOffset + 34, 99, true); // endMarker = 99

  // Loop 0 (smpOffset + 38):
  view.setInt32(smpOffset + 38, 99, true); // loop end marker
  view.setUint16(smpOffset + 42, 0, true); // fine length
  view.setInt32(smpOffset + 44, 50, true); // coarse length = 50
  view.setUint16(smpOffset + 48, 9999, true); // time infinite

  view.setUint16(smpOffset + 138, 44100, true); // sampleRate

  // PCM16 waveform at smpOffset + 150 (100 samples sine/ramp):
  for (let i = 0; i < 100; i++) {
    const val = Math.round(Math.sin((i / 100) * Math.PI * 2) * 20000);
    view.setInt16(smpOffset + 150 + i * 2, val, true);
  }

  // Partition B starts at offset 8 * AKAI_BLOCK_SIZE
  const partBOffset = 8 * AKAI_BLOCK_SIZE;
  stampPartition(disk, view, partBOffset, 8);

  // Root directory in Partition B:
  const partBVolPos = partBOffset + 0xca;
  const partBVolName = new Uint8Array([28, 30, 28, 10, 10, 10, 10, 10, 10, 10, 10, 10]); // "RTR"
  disk.set(partBVolName, partBVolPos);
  disk[partBVolPos + 12] = 1; // S1000
  view.setInt16(partBVolPos + 14, 1, true); // start block = 1 relative to part B

  const partBVol1Pos = partBOffset + 1 * AKAI_BLOCK_SIZE;
  const partBProgName = new Uint8Array([12, 11, 29, 29, 10, 10, 10, 10, 10, 10, 10, 10]); // "BASS"
  disk.set(partBProgName, partBVol1Pos);
  disk[partBVol1Pos + 16] = 'p'.charCodeAt(0);
  view.setInt16(partBVol1Pos + 20, 2, true); // start block = 2 relative to part B

  const partBProgOffset = partBOffset + 2 * AKAI_BLOCK_SIZE;
  disk[partBProgOffset] = 1; // AKAI_PROGRAM_ID
  disk.set(partBProgName, partBProgOffset + 3);
  disk[partBProgOffset + 17] = 16;
  disk[partBProgOffset + 42] = 0; // 0 keygroups

  return disk;
}
