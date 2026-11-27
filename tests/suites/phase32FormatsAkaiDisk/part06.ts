// ── phase32FormatsAkaiDisk / part06 — 11. Nero NRG v2 (NER5/DAOX) · 12. Nero NRG bare 2048 data track · 13. Nero NRG v1 (NERO/ETNF) · 14. BIN + CUE · 15. Rejections ──

import assert from 'node:assert/strict';
import { readAkaiCdPrograms, unwrapAkaiCdImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiCdContainer.ts';
import { unwrapAkaiDiskImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskContainer.ts';
import { identifyAkaiDisk } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { listZipSamplerPrograms, parseUniversalSampler } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';
import { createMockS1000Disk, test, toArrayBuffer } from './kit.ts';

const SECTOR = 2048;

function ascii(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let write = 0;
  for (const part of parts) {
    out.set(part, write);
    write += part.length;
  }
  return out;
}

function putU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, false);
}

function putU64(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, Math.floor(value / 0x100000000), false);
  view.setUint32(offset + 4, value >>> 0, false);
}

/** NER5 footer: tag plus the 64-bit offset of the first chunk. */
function footer(tag: 'NER5' | 'NERO', offset: number): Uint8Array {
  const out = new Uint8Array(tag === 'NER5' ? 12 : 8);
  out.set(ascii(tag), 0);
  const view = new DataView(out.buffer);
  if (tag === 'NER5') putU64(view, 4, offset);
  else putU32(view, 4, offset);
  return out;
}

/** Raw sectors carrying `flat` as track 1 plus optional audio sectors after it. */
function buildRawCd(flat: Uint8Array, stride: number, dataOffset: number, audioSectors = 0): Uint8Array {
  const sectors = flat.length / SECTOR;
  const out = new Uint8Array((sectors + audioSectors) * stride);
  for (let i = 0; i < sectors; i++) {
    const base = i * stride;
    out.fill(0xff, base + 1, base + 11); // sync
    out[base + 15] = 1; // Mode 1
    out.set(flat.subarray(i * SECTOR, (i + 1) * SECTOR), base + dataOffset);
  }
  return out;
}

/** Disc-at-once NRG v2: DAOX entry per track with byte offsets and sector size. */
function buildDaoNrg(flat: Uint8Array, dataSectorSize: number, dataMode: number, audioSectors: number): Uint8Array {
  const sectors = flat.length / SECTOR;
  const dataOffset = dataSectorSize === SECTOR ? 0 : 16;
  const dataTrack = new Uint8Array(sectors * dataSectorSize);
  for (let i = 0; i < sectors; i++) {
    dataTrack.set(flat.subarray(i * SECTOR, (i + 1) * SECTOR), i * dataSectorSize + dataOffset);
  }
  const audioTrack = new Uint8Array(audioSectors * 2352);
  const body = concat([dataTrack, audioTrack]);

  const entrySize = 42; // 12 ISRC + 2 sector size + 1 mode + 3 reserved + 3 x u64
  const daoSize = 22 + entrySize * 2;
  const dao = new Uint8Array(8 + daoSize);
  dao.set(ascii('DAOX'), 0);
  const view = new DataView(dao.buffer);
  putU32(view, 4, daoSize);
  dao[8 + 20] = 1; // first track
  dao[8 + 21] = 2; // last track

  const entry = (index: number, sectorSize: number, mode: number, start: number, end: number): void => {
    const at = 8 + 22 + index * entrySize;
    view.setUint16(at + 12, sectorSize, false);
    dao[at + 14] = mode;
    putU64(view, at + 18, start); // index0 (pregap)
    putU64(view, at + 26, start); // index1 (data)
    putU64(view, at + 34, end); // end of track + 1
  };
  entry(0, dataSectorSize, dataMode, 0, dataTrack.length);
  entry(1, 2352, 0x07, dataTrack.length, body.length);

  const end = new Uint8Array(8);
  end.set(ascii('END!'), 0);
  return concat([body, dao, end, footer('NER5', body.length)]);
}

/** Track-at-once NRG v1: NERO footer, ETNF entries with 32-bit offsets. */
function buildTaoNrg(flat: Uint8Array): Uint8Array {
  const body = buildRawCd(flat, 2352, 16);
  const etn = new Uint8Array(8 + 20);
  etn.set(ascii('ETNF'), 0);
  const view = new DataView(etn.buffer);
  putU32(view, 4, 20); // chunk size
  putU32(view, 8, 0); // track offset
  putU32(view, 12, body.length); // track length in bytes
  putU32(view, 16, 0x05); // raw Mode 1
  putU32(view, 20, 0); // start LBA
  putU32(view, 24, 0); // unknown
  const end = new Uint8Array(8);
  end.set(ascii('END!'), 0);
  return concat([body, etn, end, footer('NERO', body.length)]);
}

function buildCueBin(flat: Uint8Array, audioSectors: number): { bin: Uint8Array; cue: string } {
  const sectors = flat.length / SECTOR;
  const bin = buildRawCd(flat, 2352, 16, audioSectors);
  const cue = [
    'FILE "AKAI.bin" BINARY',
    '  TRACK 01 MODE1/2352',
    '    INDEX 01 00:00:00',
    '  TRACK 02 AUDIO',
    `    INDEX 00 00:00:${sectors}`,
    `    INDEX 01 00:00:${sectors + 2}`,
    '',
  ].join('\n');
  return { bin, cue };
}

export async function runPart06(): Promise<void> {
  await test('11. Nero NRG v2 (NER5/DAOX) flattens a Mode 1 track and its trailing audio track is dropped', async () => {
    const flat = createMockS1000Disk();
    const nrg = buildDaoNrg(flat, 2352, 0x05, 4);

    const image = unwrapAkaiCdImage({ data: nrg });
    assert.ok(image);
    assert.equal(image.source, 'nrg');
    assert.equal(image.geometry, 'MODE1/2352');
    assert.equal(image.dataTracks, 1);
    assert.equal(image.data.length, flat.length);
    assert.deepEqual(image.data, flat);
    assert.equal(identifyAkaiDisk(image.data), 's1000');

    const listed = readAkaiCdPrograms({ data: nrg });
    assert.ok(listed);
    assert.equal(listed.programs.length, 2);
    assert.equal(listed.programs[0].name, 'FION');
    assert.equal(listed.programs[1].name, 'BASS');

    // The universal importer reaches the same reader through the container facade.
    const wrapped = unwrapAkaiDiskImage(nrg);
    assert.equal(wrapped?.container, 'nrg');
    assert.equal((await listZipSamplerPrograms('AKAI_LIB.NRG', toArrayBuffer(nrg))).length, 2);
    const parsed = await parseUniversalSampler('AKAI_LIB.NRG', toArrayBuffer(nrg), undefined, '0:0:0');
    assert.equal(parsed.presetName, 'FION');
    assert.equal(parsed.regions.length, 1);
  });

  await test('12. NRG DAOX with a bare 2048-byte data track needs no sector surgery', async () => {
    const flat = createMockS1000Disk();
    const image = unwrapAkaiCdImage({ data: buildDaoNrg(flat, SECTOR, 0x00, 0) });

    assert.ok(image);
    assert.equal(image.source, 'nrg');
    assert.equal(image.geometry, 'MODE1/2048');
    assert.equal(image.data.length, flat.length);
    assert.deepEqual(image.data, flat);
  });

  await test('13. Nero NRG v1 (NERO/ETNF) track-at-once image reaches the reader', async () => {
    const flat = createMockS1000Disk();
    const nrg = buildTaoNrg(flat);

    const image = unwrapAkaiCdImage({ data: nrg });
    assert.ok(image);
    assert.equal(image.source, 'nrg');
    assert.equal(image.geometry, 'MODE1/2352');
    assert.deepEqual(image.data, flat);

    const listed = readAkaiCdPrograms({ data: nrg });
    assert.ok(listed);
    assert.equal(listed.programs.length, 2);
    assert.equal((await listZipSamplerPrograms('AKAI_TAO.NRG', toArrayBuffer(nrg))).length, 2);
  });

  await test('14. BIN + CUE resolves track byte ranges from the sheet and imports the program', async () => {
    const flat = createMockS1000Disk();
    const { bin, cue } = buildCueBin(flat, 3);

    // Without the sheet a 2352 .bin has no CUE map to follow.
    assert.equal(unwrapAkaiCdImage({ data: bin }), null);

    const image = unwrapAkaiCdImage({ data: bin, cueSheet: cue });
    assert.ok(image);
    assert.equal(image.source, 'cue');
    assert.equal(image.geometry, 'MODE1/2352');
    assert.equal(image.dataTracks, 1);
    assert.deepEqual(image.data, flat);

    const wrapped = unwrapAkaiDiskImage(bin, { cueSheet: cue });
    assert.equal(wrapped?.container, 'cue');
    assert.equal(wrapped?.geometry, 'MODE1/2352');

    const listed = readAkaiCdPrograms({ data: bin, cueSheet: cue });
    assert.ok(listed);
    assert.equal(listed.programs.length, 2);
  });

  await test('15. Audio-only sheets and broken NRG chains are rejected instead of guessed', async () => {
    const { bin } = buildCueBin(createMockS1000Disk(), 0);
    const audioOnly = 'FILE "x.bin" BINARY\n  TRACK 01 AUDIO\n    INDEX 01 00:00:00\n';
    assert.equal(unwrapAkaiCdImage({ data: bin, cueSheet: audioOnly }), null);

    const noFooter = buildDaoNrg(createMockS1000Disk(), 2352, 0x05, 0).slice(0, 4096);
    assert.equal(unwrapAkaiCdImage({ data: noFooter }), null);

    const bogusChain = concat([new Uint8Array(64), footer('NER5', 4)]);
    assert.equal(unwrapAkaiCdImage({ data: bogusChain }), null);
  });
}
