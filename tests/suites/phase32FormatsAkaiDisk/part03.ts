// ── phase32FormatsAkaiDisk / part03 — 6. raw 2352-sector images · 7. Nero-style 150-sector pregap · 8. MDX block chain and importer dispatch ──

import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { unwrapAkaiDiskImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskContainer.ts';
import { identifyAkaiDisk, listAkaiDiskPrograms } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { listZipSamplerPrograms, parseUniversalSampler } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';
import { createMockS1000Disk, test, toArrayBuffer } from './kit.ts';

const SECTOR = 2048;

function wrapRaw(flat: Uint8Array, stride: number, dataOffset: number): Uint8Array {
  const sectors = flat.length / SECTOR;
  const out = new Uint8Array(sectors * stride);
  for (let i = 0; i < sectors; i++) {
    const base = i * stride;
    out[base] = 0;
    out.fill(0xff, base + 1, base + 11);
    out[base + 11] = 0;
    out.set(flat.subarray(i * SECTOR, (i + 1) * SECTOR), base + dataOffset);
  }
  return out;
}

function buildMdx(flat: Uint8Array): Uint8Array {
  const blockSize = 32768;
  const blocks: Uint8Array[] = [];
  for (let offset = 0; offset < flat.length; offset += blockSize) {
    blocks.push(deflateRawSync(flat.subarray(offset, Math.min(offset + blockSize, flat.length))));
  }
  const payloadLength = blocks.reduce((total, block) => total + block.length, 0);
  const descriptorOffset = 0x40 + payloadLength;
  const out = new Uint8Array(descriptorOffset + 640);
  out.set(new TextEncoder().encode('MEDIA DESCRIPTOR'), 0);
  out[0x10] = 2;
  const view = new DataView(out.buffer);
  view.setUint32(0x30, descriptorOffset, true);
  view.setUint32(0x34, 0, true);
  let write = 0x40;
  for (const block of blocks) {
    out.set(block, write);
    write += block.length;
  }
  return out;
}

export async function runPart03(): Promise<void> {
  await test('6. Raw 2352-sector CD image is flattened back to Akai blocks', async () => {
    const flat = createMockS1000Disk();
    const image = unwrapAkaiDiskImage(wrapRaw(flat, 2352, 16));

    assert.ok(image);
    assert.equal(image.container, 'rawcd');
    assert.equal(image.geometry, 'MODE1/2352');
    assert.equal(image.data.length, flat.length);
    assert.equal(identifyAkaiDisk(image.data), 's1000');
    assert.equal(listAkaiDiskPrograms(image.data).length, 2);
  });

  await test('7. Nero-style 150-sector pregap is skipped before the Akai partition', async () => {
    const flat = createMockS1000Disk();
    const wrapped = new Uint8Array(150 * SECTOR + flat.length);
    wrapped.set(flat, 150 * SECTOR);
    const image = unwrapAkaiDiskImage(wrapped);

    assert.ok(image);
    assert.equal(image.container, 'flat');
    assert.equal(image.data.length, flat.length);
    assert.equal(identifyAkaiDisk(image.data), 's1000');
    assert.equal(listAkaiDiskPrograms(image.data).length, 2);
  });

  await test('8. MDX block chain reaches the normal Akai importer', async () => {
    const flat = createMockS1000Disk();
    const mdx = buildMdx(flat);
    const image = unwrapAkaiDiskImage(mdx);

    assert.ok(image);
    assert.equal(image.container, 'mdx');
    assert.equal(image.data.length, flat.length);
    assert.equal(identifyAkaiDisk(image.data), 's1000');

    const programs = await listZipSamplerPrograms('AKAI.MDX', toArrayBuffer(mdx));
    assert.equal(programs.length, 2);
    const parsed = await parseUniversalSampler('AKAI.MDX', toArrayBuffer(mdx), undefined, '0:0:0');
    assert.equal(parsed.presetName, 'FION');
  });
}
