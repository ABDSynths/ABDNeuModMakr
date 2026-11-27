// ─────────────────────────────────────────────────────────
// akaiCdWriter — S1000 image layout and round-trip
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import {
  AkaiS1000DiskReader,
  decodeAkaiText,
  identifyAkaiDisk,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { writeAkaiCdImage } from '../../../src/core/export/akaiCdWriter.ts';
import { BASS_PCM, SAMP_PCM, entryAt, imageOptions } from './fixtures.ts';

const BLOCK = 0x2000;
const image = writeAkaiCdImage(imageOptions());
const view = new DataView(image.buffer, image.byteOffset, image.byteLength);

// 1. Cabecera de partición: tamaño, tabla (i * 3333), eco en 0xC6 y 2F 00.
assert.equal(identifyAkaiDisk(image), 's1000');
assert.equal(image.length, 32 * BLOCK);
assert.equal(view.getUint16(0, true), 32);
for (let i = 0; i < 97; i++) {
  assert.equal(view.getUint16(4 + i * 2, true), ((i + 1) * 3333) & 0xffff, `partition entry ${i}`);
}
assert.equal(view.getUint16(0xc6, true), (0xb9d5 + 32) & 0xffff);
assert.equal(image[0xc8], 0x2f);
assert.equal(image[0xc9], 0x00);

// 2. Volumen en 0xCA: nombre, tipo S1000 y directorio en el clúster 3.
assert.equal(decodeAkaiText(image, 0xca, 12), 'TEST');
assert.equal(view.getUint16(0xca + 12, true), 1);
assert.equal(view.getUint16(0xca + 14, true), 3);
assert.equal(decodeAkaiText(image, 0xca + 16, 12), 'VOLUME 002');
assert.equal(view.getUint16(0xca + 16 + 12, true), 0);

// 3. FAT: 0-3 sistema/directorio, un fichero por clúster y fin de cadena.
const fat = (cluster: number): number => view.getUint16(0x70a + cluster * 2, true);
assert.deepEqual([fat(0), fat(1), fat(2), fat(3)], [0x4000, 0x4000, 0x4000, 0x4000]);
assert.deepEqual([fat(4), fat(5), fat(6), fat(7)], [0xc000, 0xc000, 0xc000, 0]);

// 4. Directorio: tipo, relleno 0x20, tamaño u24, inicio y tag por disco.
const [prog, samp, bass] = [entryAt(image, 0), entryAt(image, 1), entryAt(image, 2)];
assert.equal(prog.type, 0x70);
assert.equal(prog.size, 150 * 3);
assert.equal(prog.start, 4);
for (let i = 12; i < 16; i++) assert.equal(image[3 * BLOCK + i], 0x20, `padding byte ${i}`);
assert.equal(view.getUint16(3 * BLOCK + 22, true), 0x041e);
assert.deepEqual([samp.type, samp.size, samp.start], [0x73, 150 + 512 * 2, 5]);
assert.deepEqual([bass.type, bass.size, bass.start], [0x73, 150 + 64 * 2, 6]);

// 5. Programa: cabecera, contador de keygroups, cadena `next` y 4 zonas.
const progAt = prog.start * BLOCK;
assert.equal(image[progAt], 1);
assert.equal(view.getUint16(progAt + 1, true), 150);
assert.equal(decodeAkaiText(image, progAt + 3, 12), 'PIANO');
assert.deepEqual(
  [image[progAt + 0x0f], image[progAt + 0x11], image[progAt + 0x19], image[progAt + 0x2a]],
  [3, 16, 90, 2]
);
const kg1 = progAt + 150;
const kg2 = progAt + 300;
assert.equal(image[kg1], 2);
assert.equal(view.getUint16(kg1 + 1, true), 300);
assert.equal(view.getUint16(kg2 + 1, true), 0);
assert.deepEqual([image[kg1 + 30], image[kg1 + 31]], [0, 4]);
assert.equal(decodeAkaiText(image, kg1 + 34, 12), 'SAMP');
assert.equal(view.getUint16(kg1 + 34 + 22, true), 0xffff);
assert.equal(decodeAkaiText(image, kg2 + 34 + 24, 12), 'BASS');

// 6. Sample: rate válido, loop, pareja, cabecera de 150 B y PCM idéntico.
const smpAt = samp.start * BLOCK;
assert.equal(image[smpAt], 3);
assert.deepEqual([image[smpAt + 1], image[smpAt + 2], image[smpAt + 0x0f]], [1, 60, 0x80]);
// firstActiveLoop es 0-based: el lector MIT recorre los loops desde ese índice.
assert.deepEqual([image[smpAt + 0x10], image[smpAt + 0x11], image[smpAt + 0x13]], [1, 0, 1]);
assert.deepEqual(
  [0x1a, 0x1e, 0x22].map((offset) => view.getUint32(smpAt + offset, true)),
  [512, 0, 511]
);
assert.deepEqual(
  [view.getUint32(smpAt + 0x26, true), view.getUint32(smpAt + 0x2c, true), view.getUint16(smpAt + 0x30, true)],
  [400, 101, 9999]
);
assert.deepEqual(
  [view.getUint16(smpAt + 0x88, true), view.getUint16(smpAt + 0x8a, true)],
  [0xffff, 44100]
);
for (let i = 0; i < SAMP_PCM.length; i++) {
  assert.equal(view.getInt16(smpAt + 150 + i * 2, true), SAMP_PCM[i], `pcm word ${i}`);
}
assert.equal(view.getUint32(bass.start * BLOCK + 0x1a, true), BASS_PCM.length);

// 7. Round-trip con nuestro lector: listado, programa, zonas y audio.
const reader = new AkaiS1000DiskReader(image);
const listed = reader.listPrograms();
assert.deepEqual(listed.map((p) => p.name), ['PIANO']);
assert.equal(listed[0].detail, 'Part A / Vol TEST');

const { program, samples } = reader.parseProgramAndSamples('0:0:0');
assert.equal(program.name, 'PIANO');
assert.deepEqual([program.midiProgramNumber, program.polyphony, program.volume], [3, 16, 90]);
assert.equal(program.keygroups.length, 2);
assert.deepEqual(
  program.keygroups.map((kg) => [kg.lowKey, kg.highKey]),
  [[24, 59], [60, 96]]
);
assert.deepEqual(
  program.keygroups[1].samples.slice(0, 2).map((z) => [z.name, z.lowVelocity, z.highVelocity]),
  [['SAMP', 1, 64], ['BASS', 65, 127]]
);

assert.deepEqual([...samples.keys()].sort(), ['BASS', 'SAMP']);
const parsedSamp = samples.get('SAMP');
const parsedBass = samples.get('BASS');
assert.ok(parsedSamp && parsedBass);
assert.deepEqual(parsedSamp.samples16, SAMP_PCM);
assert.deepEqual(parsedBass.samples16, BASS_PCM);
assert.deepEqual([parsedSamp.sampleRate, parsedBass.sampleRate], [44100, 22050]);
assert.deepEqual([parsedSamp.activeLoops, parsedBass.activeLoops], [1, 0]);
assert.deepEqual(
  [parsedSamp.loops[0].marker, parsedSamp.loops[0].coarseLength, parsedSamp.loops[0].time],
  [400, 101, 9999]
);

console.log('  [OK] 1. S1000 layout matches the MIT spec and round-trips through the reader');
