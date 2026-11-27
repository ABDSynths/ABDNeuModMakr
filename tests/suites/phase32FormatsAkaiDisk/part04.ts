// ── phase32FormatsAkaiDisk / part04 — 9. HxC/Gotek HFE rev0: MFM sectors, CRC, raw 800K image and 12-bit sample import ──

import assert from 'node:assert/strict';
import { unwrapAkaiDiskImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskContainer.ts';
import { identifyAkaiDisk, listAkaiDiskPrograms } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { parseUniversalSampler } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';
import { createMockS900Floppy, test, toArrayBuffer } from './kit.ts';
import { buildHfe, concatCells, encodeHfeSector } from './fixtures/hfe.ts';

const SECTOR = 1024;

/** 80 cylinders x 2 sides x 5 sectors of the flat S900 image, as HFE rev 0. */
function hfeFromFloppy(flat: Uint8Array): Uint8Array {
  const cells: Uint8Array[] = [];
  for (let side = 0; side < 2; side++) {
    cells.push(
      concatCells(
        Array.from({ length: 5 }, (_, i) =>
          encodeHfeSector(0, side, i + 1, flat.subarray((side * 5 + i) * SECTOR, (side * 5 + i + 1) * SECTOR))
        )
      )
    );
  }
  return buildHfe({ tracks: 80, sides: 2, cells });
}

export async function runPart04(): Promise<void> {
  await test('9. HFE rev0 decodes to a raw 800K S950 image and imports its 12-bit sample', async () => {
    const hfe = hfeFromFloppy(createMockS900Floppy());
    const image = unwrapAkaiDiskImage(hfe);

    assert.ok(image);
    assert.equal(image.container, 'hfe');
    assert.equal(image.data.length, 800 * 1024);
    assert.equal(identifyAkaiDisk(image.data), 's900');

    const programs = listAkaiDiskPrograms(image.data);
    assert.equal(programs.length, 1);
    assert.equal(programs[0].name, 'S900LEAD');

    const parsed = await parseUniversalSampler('DSKA0000.HFE', toArrayBuffer(hfe), undefined, programs[0].id);
    assert.equal(parsed.presetName, 'S900LEAD');
    assert.ok(parsed.audioBuffers.size > 0);
  });
}
