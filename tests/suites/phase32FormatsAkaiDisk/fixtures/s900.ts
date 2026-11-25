// ─────────────────────────────────────────────────────────
// phase32FormatsAkaiDisk — synthetic Akai S900 floppy image
// ─────────────────────────────────────────────────────────

export const S900_BLOCK_SIZE = 1024;
export function createMockS900Floppy(): Uint8Array {
  // Standard 720KB floppy = 720 * 1024 bytes
  const disk = new Uint8Array(720 * S900_BLOCK_SIZE);
  const view = new DataView(disk.buffer);

  // Directory entry 0: Program 'P' "S900LEAD"
  const pName = 'S900LEAD  ';
  for (let i = 0; i < 10; i++) disk[i] = pName.charCodeAt(i);
  disk[16] = 'P'.charCodeAt(0);
  const progLen = 36 + 70; // Header + 1 keygroup
  disk[17] = progLen & 0xff;
  disk[18] = (progLen >> 8) & 0xff;
  disk[19] = 0;
  view.setUint16(20, 2, true); // startBlock = 2

  // Directory entry 1: Sample 'S' "S900SMP   "
  const sOffset = 24;
  const sName = 'S900SMP   ';
  for (let i = 0; i < 10; i++) disk[sOffset + i] = sName.charCodeAt(i);
  disk[sOffset + 16] = 'S'.charCodeAt(0);
  const sampleLen = 60 + 100; // Header + 100 bytes sample data
  disk[sOffset + 17] = sampleLen & 0xff;
  disk[sOffset + 18] = (sampleLen >> 8) & 0xff;
  disk[sOffset + 19] = 0;
  view.setUint16(sOffset + 20, 3, true); // startBlock = 3

  // Inside Program at Block 2:
  const pBlock = 2 * S900_BLOCK_SIZE;
  for (let i = 0; i < 10; i++) disk[pBlock + i] = pName.charCodeAt(i);
  disk[pBlock + 21] = 1; // numberOfKeygroups = 1

  // Keygroup 0 at pBlock + 36:
  const kgPos = pBlock + 36;
  disk[kgPos] = 96; // keyHigh
  disk[kgPos + 1] = 24; // keyLow
  disk[kgPos + 2] = 64; // velocitySwitchValue
  disk[kgPos + 3] = 10; // attack
  disk[kgPos + 4] = 30; // decay
  disk[kgPos + 5] = 70; // sustain
  disk[kgPos + 6] = 20; // release

  // Layer 1 (kgPos + 21):
  const l1Pos = kgPos + 21;
  for (let i = 0; i < 10; i++) disk[l1Pos + i] = sName.charCodeAt(i);
  disk[l1Pos + 18] = 99; // filter cutoff

  // Inside Sample at Block 3:
  const sBlock = 3 * S900_BLOCK_SIZE;
  for (let i = 0; i < 10; i++) disk[sBlock + i] = sName.charCodeAt(i);
  view.setUint32(sBlock + 16, 50, true); // sampleLength = 50
  view.setUint16(sBlock + 20, 22050, true); // sampleRate = 22050
  view.setUint16(sBlock + 22, 60 * 16, true); // nominalPitch = C3
  disk[sBlock + 26] = 'L'.charCodeAt(0); // playbackMode = 'L'
  view.setUint32(sBlock + 28, 49, true); // end
  view.setUint32(sBlock + 32, 0, true); // start
  view.setUint32(sBlock + 36, 25, true); // loopLength
  disk[sBlock + 43] = 'N'.charCodeAt(0); // direction = 'N'

  // Audio data at sBlock + 60
  for (let i = 0; i < 100; i++) {
    disk[sBlock + 60 + i] = (i * 7) & 0xff;
  }

  return disk;
}
