// ── phase32FormatsAkaiDisk / part08 — 19. 12-bit unpacking · 20. ADPCM accumulator · 21. tiny S950 HFE ──

import assert from 'node:assert/strict';
import {
  decodeS900AudioToPcm16,
  type AkaiS900Sample,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { extractHfeImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiHfe.ts';
import { unwrapAkaiDiskImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskContainer.ts';
import { buildHfe, concatCells, encodeHfeSector, HFE_SECTOR_SIZE } from './fixtures/hfe.ts';
import { test } from './kit.ts';

/** The decoder only needs the payload and its declared length. */
function sample(data: Uint8Array, sampleLength: number, compression = 0): AkaiS900Sample {
  return {
    name: 'PACK12',
    sampleLength,
    sampleRate: 22050,
    nominalPitch: 60 * 16,
    loudnessOffset: 0,
    playbackMode: 'O',
    end: 0,
    start: 0,
    loopLength: 0,
    direction: 'N',
    sampleData: data,
    compression,
  };
}

/**
 * Packs 12-bit words the way an S900 sample block is laid out (independent of
 * the decoder): per pair, one nibble-pair byte plus the high byte of the first
 * sample, then a second block with the high bytes of the second half.
 */
function pack12(values: number[]): Uint8Array {
  const half = values.length / 2;
  const out = new Uint8Array(values.length + half);
  for (let i = 0; i < half; i++) {
    out[i * 2] = ((values[i] & 0x0f) << 4) | (values[i + half] & 0x0f);
    out[i * 2 + 1] = (values[i] >> 4) & 0xff;
    out[values.length + i] = (values[i + half] >> 4) & 0xff;
  }
  return out;
}

function pattern(head: number, sec: number, index: number): number {
  return (head * 61 + sec * 17 + index * 3) & 0xff;
}

function tinyHfe(overrides: { revision?: number; encoding?: number } = {}): Uint8Array {
  const cells: Uint8Array[] = [];
  for (let side = 0; side < 2; side++) {
    const sectors: Uint8Array[] = [];
    for (let sec = 1; sec <= 5; sec++) {
      const data = new Uint8Array(HFE_SECTOR_SIZE);
      for (let i = 0; i < data.length; i++) data[i] = pattern(side, sec, i);
      sectors.push(encodeHfeSector(0, side, sec, data));
    }
    cells.push(concatCells(sectors));
  }
  return buildHfe({ tracks: 1, sides: 2, cells, ...overrides });
}

export async function runPart08(): Promise<void> {
  await test('19. uncompressed S900 payload unpacks to 12-bit values sign-extended to 16-bit PCM', async () => {
    const values = [0x123, 0xedd, 0x7ff, 0x800, 0x000, 0x001, 0xfff, 0x400];
    const payload = pack12(values);
    assert.equal(payload.length, 12); // 8 samples * 1.5 bytes

    const pcm = decodeS900AudioToPcm16(sample(payload, values.length));
    assert.deepEqual(Array.from(pcm), [
      0x1230, -4656, 32752, -32768, 0, 16, -16, 16384,
    ]);
  });

  await test('20. compressed S900 stream accumulates signed deltas per 10-sample group', async () => {
    // 4-bit code 12 => deltas of 4 magnitude bits; 10 sign bits (all +) and ten
    // magnitudes of 1, so the increment grows 1,2,3.. and the value accumulates.
    const payload = new Uint8Array([0xc0, 0x00, 0x44, 0x44, 0x44, 0x44, 0x44]);
    const pcm = decodeS900AudioToPcm16(sample(payload, 20, 1));

    assert.equal(pcm.length, 20);
    assert.deepEqual(Array.from(pcm.subarray(0, 10)), [
      16, 48, 96, 160, 240, 336, 448, 576, 720, 880,
    ]);
    assert.deepEqual(Array.from(pcm.subarray(10)), new Array(10).fill(0));
  });

  await test('21. a one-track HFE rev0 decodes with its S950 geometry and rejects other revisions', async () => {
    const hfe = tinyHfe();
    const decoded = extractHfeImage(hfe);

    assert.ok(decoded);
    assert.equal(decoded.tracks, 1);
    assert.equal(decoded.sides, 2);
    assert.equal(decoded.sectorsPerTrack, 5);
    assert.equal(decoded.badCrc, 0);
    assert.equal(decoded.missing, 0);
    assert.equal(decoded.data.length, 10 * HFE_SECTOR_SIZE);

    // head 1 / sector 3 lives at LBA head * 5 + (sec - 1).
    const offset = (1 * 5 + 2) * HFE_SECTOR_SIZE;
    for (let i = 0; i < HFE_SECTOR_SIZE; i += 97) {
      assert.equal(decoded.data[offset + i], pattern(1, 3, i));
    }

    const unwrapped = unwrapAkaiDiskImage(hfe);
    assert.equal(unwrapped?.container, 'hfe');
    assert.equal(unwrapped?.data.length, 10 * HFE_SECTOR_SIZE);

    // Revision 1 and non-MFM encodings reuse the magic but not the cell layout.
    assert.equal(extractHfeImage(tinyHfe({ revision: 1 })), null);
    assert.equal(extractHfeImage(tinyHfe({ encoding: 1 })), null);
    assert.equal(unwrapAkaiDiskImage(tinyHfe({ revision: 1 })), null);
  });
}
