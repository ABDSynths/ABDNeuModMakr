// ─────────────────────────────────────────────────────────
// tests/akai_s950_abdbank.test.ts
//
// Bloque `akaiS950` de un .abdbank. El disco y los keygroups son sintéticos:
// solo se usan los códigos de nuestro contrato, sin bytes de ROM ni samples 12-bit.
// ─────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWavPcm16 } from '../src/core/dsp/WavDecoder.ts';
import { buildCanonicalAbdbank } from '../src/core/abdbank/builder.ts';
import type { AbdbankSampleEntry } from '../src/core/abdbank/types.ts';
import {
  buildAkaiS950Block,
  extractAkaiS950PhysicalPatch,
  isAkaiS950DiskImage,
  parseAkaiS950Program,
  type AkaiS950ZoneMeta,
} from '../src/core/abdbank/akaiS950Bank.ts';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../src/formats/ZipArchive.ts';

const BLOCKS = 800;
const FAT_OFFSET = 0x600;
const FAT_END = 0x8000;
const PROGRAM_BLOCK = 4;
const PROGRAM_HEADER = 38;
const KEYGROUP_SIZE = 70;

function makeDisk(): Uint8Array {
  const disk = new Uint8Array(BLOCKS * 1024);
  const u16 = (at: number, value: number): void => {
    disk[at] = value & 0xff;
    disk[at + 1] = (value >> 8) & 0xff;
  };
  const set = (kg: number, at: number, value: number): void => {
    disk[PROGRAM_BLOCK * 1024 + PROGRAM_HEADER + kg * KEYGROUP_SIZE + at] = value;
  };
  const ascii = (kg: number, at: number, text: string): void => {
    for (let i = 0; i < text.length; ++i) set(kg, at + i, text.charCodeAt(i));
  };

  const name = new TextEncoder().encode('TESTPROG');
  disk.set(name, 0);
  disk[16] = 'P'.charCodeAt(0);
  const length = PROGRAM_HEADER + 2 * KEYGROUP_SIZE;
  disk[17] = length & 0xff;
  disk[18] = (length >> 8) & 0xff;
  disk[19] = (length >> 16) & 0xff;
  u16(20, PROGRAM_BLOCK);
  u16(FAT_OFFSET + PROGRAM_BLOCK * 2, PROGRAM_BLOCK + 1);
  u16(FAT_OFFSET + (PROGRAM_BLOCK + 1) * 2, FAT_END);

  set(0, 0, 48);
  set(0, 1, 71);
  set(0, 2, 96);
  set(0, 3, 99);
  set(0, 18, 0xff); // cuatro flags conocidos + bits reservados
  set(0, 42, 16);   // 1/16 de semitono = 100 cents
  set(0, 43, 0xfe); // -2 semitonos
  set(0, 44, 60);
  set(0, 45, 10);
  set(0, 64, 32);   // 200 cents
  set(0, 65, 2);
  set(0, 66, 85);
  set(0, 67, 0xf6); // -10
  ascii(0, 24, 'SOFT');
  ascii(0, 46, 'LOUD');
  for (let o = 34; o <= 37; ++o) set(0, o, 0x20); // envolvente VCF en blanco

  set(1, 0, 72);
  set(1, 1, 84);
  set(1, 2, 128);
  set(1, 3, 99);
  ascii(1, 24, 'SOFT');
  ascii(1, 46, 'MISSING');
  return disk;
}

test('Fase 4 S950: detecta y parsea un disco S950 sintético', () => {
  const disk = makeDisk();
  assert.equal(isAkaiS950DiskImage(disk), true);
  assert.equal(isAkaiS950DiskImage(new Uint8Array(1024)), false);

  const program = parseAkaiS950Program(disk);
  assert.equal(program.name, 'TESTPROG');
  assert.equal(program.keygroups.length, 2);
  const kg = program.keygroups[0];
  assert.equal(kg.params.vcaAttack, 99);
  assert.equal(kg.params.softTranspose, -2);
  assert.equal(kg.params.loudLoudness, -10);
  assert.equal(kg.params.vcfSustain, 99, 'VCF en blanco es sustain plano, no 32');
  assert.equal(kg.params.vcfAttack, 0);
  assert.equal(kg.flags, 0x1d, 'solo los cuatro bits conocidos viajan');
  assert.equal(kg.softSampleName, 'SOFT');
  assert.equal(kg.loudSampleName, 'LOUD');
});

test('Fase 4 S950: el bloque lleva 38 campos y cuenta los samples ausentes', () => {
  const program = parseAkaiS950Program(makeDisk());
  const block = buildAkaiS950Block(program, new Map([
    ['SOFT.wav', 'w_soft'],
    ['LOUD.wav', 'w_loud'],
  ]));
  assert.equal(block.engineTypeId, 'akai_s950_synth');
  assert.equal(block.schemaVersion, 1);
  const zones = block.keygroups as AkaiS950ZoneMeta[];
  assert.equal(zones.length, 2);
  assert.equal(zones[0].softWaveId, 'w_soft');
  assert.equal(zones[0].loudWaveId, 'w_loud');
  assert.equal(zones[1].loudWaveId, '', 'un sample sin WAV no se inventa');
  assert.equal(zones[0].softFineCents, 100);
  assert.equal(zones[0].loudFineCents, 200);
  assert.equal(Object.keys(zones[0].params).length, 38);
});

test('Fase 4 S950: round-trip .abdbank con bloque akaiS950', async () => {
  const program = parseAkaiS950Program(makeDisk());
  const wav = encodeWavPcm16([new Float32Array(64).fill(0.1)], 44100);
  const samples: AbdbankSampleEntry[] = [
    {
      name: 'SOFT.wav',
      data: new Uint8Array(wav),
      rootKey: 60,
      lowKey: 48,
      highKey: 84,
      lowVelocity: 1,
      highVelocity: 127,
    },
  ];
  const built = buildCanonicalAbdbank(samples, {
    bankName: 'Synthetic S950',
    targetHardwareFamily: 'Akai S900/S950 Clean-Room Compatible',
    physicalPatchTemplate: extractAkaiS950PhysicalPatch(program),
    manifestExtra: ({ sampleNameToWaveId }) => ({
      akaiS950: buildAkaiS950Block(program, sampleNameToWaveId),
    }),
  });

  const index = indexZipArchiveCapped(built.zipBytes);
  assert.equal(index[0].path, 'manifest.json');
  const manifestBytes = await extractZipEntryCapped(built.zipBytes, index[0]);
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as Record<string, unknown>;
  const tones = manifest.tones as Array<{ partials: Array<{ cutoffHz: number; ampEnv4T4L: { t1Ms: number } }> }>;
  assert.ok(tones && tones.length > 0);
  assert.ok(tones[0].partials[0].cutoffHz > 500, 'cutoffHz canónico S950 presente');
  assert.ok(tones[0].partials[0].ampEnv4T4L.t1Ms > 0, 'ampEnv4T4L S950 presente');

  const block = manifest.akaiS950 as ReturnType<typeof buildAkaiS950Block>;
  assert.equal(block.engineTypeId, 'akai_s950_synth');
  assert.equal((block.keygroups as AkaiS950ZoneMeta[]).length, 2);
  assert.equal((block.keygroups as AkaiS950ZoneMeta[])[0].softWaveId.startsWith('w_'), true);
});
