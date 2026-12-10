// ─────────────────────────────────────────────────────────
// tests/akai_s3k_abdbank.test.ts
//
// Bloque `akaiS3K` de un .abdbank. El disco y los keygroups son sintéticos:
// solo se usan la geometría y los dominios de nuestro CDD. No hay ROM, ZIP,
// coeficientes ni samples reales.
// ─────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWavPcm16 } from '../src/core/dsp/WavDecoder.ts';
import { buildCanonicalAbdbank } from '../src/core/abdbank/builder.ts';
import type { AbdbankSampleEntry } from '../src/core/abdbank/types.ts';
import {
  AKAI_S3K_BLOCK_SIZE, AKAI_S3K_HEADER_SIZE, AKAI_S3K_KEYGROUP_SIZE,
  AKAI_S3K_ZONE_SIZE, buildAkaiS3KBlock, extractAkaiS3KPhysicalPatch, isAkaiS3KImage,
  parseAkaiS3KProgram, parseAkaiS3KProgramFile,
  type AkaiS3KBankBlock, type AkaiS3KZoneMeta,
} from '../src/core/abdbank/akaiS3KBank.ts';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../src/formats/ZipArchive.ts';

const PROGRAM_BLOCK = 2;
const PROGRAM_LENGTH = AKAI_S3K_HEADER_SIZE + 2 * AKAI_S3K_KEYGROUP_SIZE;

function makeDisk(): Uint8Array {
  const disk = new Uint8Array(4 * AKAI_S3K_BLOCK_SIZE);
  const u32 = (at: number, value: number): void => {
    disk[at] = value & 0xff;
    disk[at + 1] = (value >> 8) & 0xff;
    disk[at + 2] = (value >> 16) & 0xff;
    disk[at + 3] = (value >> 24) & 0xff;
  };
  const u16 = (at: number, value: number): void => {
    disk[at] = value & 0xff;
    disk[at + 1] = (value >> 8) & 0xff;
  };
  const set = (at: number, value: number): void => { disk[at] = value & 0xff; };
  const ascii = (at: number, text: string): void => {
    for (let i = 0; i < text.length; ++i) set(at + i, text.charCodeAt(i));
  };

  ascii(0, 'TESTPROG');
  set(16, 0xf0);
  u32(20, PROGRAM_LENGTH);
  u32(24, PROGRAM_BLOCK);
  u32(AKAI_S3K_BLOCK_SIZE + PROGRAM_BLOCK * 4, PROGRAM_BLOCK + 1);
  u32(AKAI_S3K_BLOCK_SIZE + (PROGRAM_BLOCK + 1) * 4, 0xffffffff);

  const base = PROGRAM_BLOCK * AKAI_S3K_BLOCK_SIZE;
  set(base + 32, 70);
  set(base + 33, 90);
  set(base + 36, 12);
  set(base + 48, 20);
  set(base + 56, 9);   // ENV1 attack
  set(base + 59, 44);  // ENV1 release

  const kg = (index: number): number => base + AKAI_S3K_HEADER_SIZE + index * AKAI_S3K_KEYGROUP_SIZE;
  set(kg(0), 48); set(kg(0) + 1, 72);
  set(kg(0) + 2, 70); set(kg(0) + 3, 90); set(kg(0) + 4, 32);
  set(kg(0) + 5, 1); set(kg(0) + 6, 3); set(kg(0) + 7, 50);
  const z0 = kg(0) + 16;
  set(z0, 48); set(z0 + 1, 72); set(z0 + 3, 100);
  u16(z0 + 4, 7); set(z0 + 6, 60); set(z0 + 7, 74); set(z0 + 8, 0xf8);
  set(z0 + 9, 90); set(z0 + 10, 32); set(z0 + 11, 1); set(z0 + 12, 1);
  u16(z0 + 16, 100); u16(z0 + 18, 900);
  ascii(z0 + 32, 'SAMPLE_A');
  const z1 = kg(0) + 16 + AKAI_S3K_ZONE_SIZE;
  set(z1, 101); set(z1 + 1, 127); set(z1 + 2, 127);
  ascii(z1 + 32, 'MISSING');

  set(kg(1), 73); set(kg(1) + 1, 84);
  const z2 = kg(1) + 16;
  set(z2, 73); set(z2 + 1, 84); set(z2 + 2, 127);
  ascii(z2 + 32, 'SAMPLE_A');
  return disk;
}

test('Fase 4 S3K: detecta y parsea un disco sintético sin tocar la ROM', () => {
  const disk = makeDisk();
  assert.equal(isAkaiS3KImage(disk), true);
  assert.equal(isAkaiS3KImage(new Uint8Array(1024)), false);

  const program = parseAkaiS3KProgram(disk);
  assert.equal(program.name, 'TESTPROG');
  assert.equal(program.keygroups.length, 2);
  assert.equal(program.params.programTune, 70);
  assert.equal(program.params.env1Attack, 9);
  assert.equal(program.params.env1Release, 44);
  const kg = program.keygroups[0];
  assert.equal(kg.params.outputPort, 1);
  assert.equal(kg.zones.length, 4);
  assert.equal(kg.zones[0].sampleId, 7);
  assert.equal(kg.zones[0].coarse, -8);
  assert.equal(kg.zones[0].loops[0].start, 100);
  assert.equal(kg.zones[1].sampleName, 'MISSING');
});

test('Fase 4 S3K: un .P3 suelto se parsea sin FAT', () => {
  const disk = makeDisk();
  const file = disk.subarray(PROGRAM_BLOCK * AKAI_S3K_BLOCK_SIZE,
    PROGRAM_BLOCK * AKAI_S3K_BLOCK_SIZE + PROGRAM_LENGTH);
  const program = parseAkaiS3KProgramFile(file);
  assert.equal(program.name, 'P3PROGRAM');
  assert.equal(program.keygroups.length, 2);
  assert.throws(() => parseAkaiS3KProgramFile(file.subarray(0, 100)));
});

test('Fase 4 S3K: el bloque declara sin medir y cuenta los samples ausentes', () => {
  const block = buildAkaiS3KBlock(parseAkaiS3KProgram(makeDisk()), new Map([
    ['SAMPLE_A.wav', 'w_s3k_a'],
  ]));
  assert.equal(block.engineTypeId, 'akai_s3k_synth');
  assert.equal(block.calibration.measured, false);
  assert.equal(block.calibration.tolerance, 'sin medir');
  assert.equal(block.provenance.copiedCoefficients, false);
  assert.equal(block.geometry.voices, 32);
  assert.equal(block.geometry.zonesPerKeygroup, 4);
  assert.equal(block.geometry.timeStretch, false);
  assert.equal(block.zones.length, 8);
  assert.equal(block.missingSamples, 6);
  const zones = block.zones as AkaiS3KZoneMeta[];
  assert.equal(zones[0].waveId, 'w_s3k_a');
  assert.equal(zones[1].waveId, '');
  assert.equal(zones[0].velLow, 0);
  assert.equal(zones[0].velHigh, 100);
  assert.ok(block.stateJson.includes('"kg0.z0.velLow":0'));
  assert.ok(block.stateJson.includes('"kg0.z0.lowKey":48'));
  assert.ok(block.stateJson.includes('"kg0.z0.velHigh":100'));
  assert.ok(block.stateJson.includes('"kg0.z0.rootKey":60'));
  assert.ok(block.stateJson.includes('"engine":"akai_s3k_synth"'));
});

test('Fase 4 S3K: round-trip .abdbank con bloque akaiS3K', async () => {
  const program = parseAkaiS3KProgram(makeDisk());
  const wav = encodeWavPcm16([new Float32Array(64).fill(0.1)], 44100);
  const samples: AbdbankSampleEntry[] = [{
    name: 'SAMPLE_A.wav', data: new Uint8Array(wav), rootKey: 60,
    lowKey: 48, highKey: 84, lowVelocity: 1, highVelocity: 127,
  }];
  const built = buildCanonicalAbdbank(samples, {
    bankName: 'Synthetic S3000XL',
    targetHardwareFamily: 'Akai S2000/S3000XL Clean-Room Compatible',
    physicalPatchTemplate: extractAkaiS3KPhysicalPatch(program),
    manifestExtra: ({ sampleNameToWaveId }) => ({ akaiS3K: buildAkaiS3KBlock(program, sampleNameToWaveId) }),
  });
  const index = indexZipArchiveCapped(built.zipBytes);
  const bytes = await extractZipEntryCapped(built.zipBytes, index[0]);
  const manifest = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  const tones = manifest.tones as Array<{ partials: Array<{ cutoffHz: number; ampEnv4T4L: { t1Ms: number } }> }>;
  assert.ok(tones && tones.length > 0);
  assert.ok(tones[0].partials[0].cutoffHz > 500, 'cutoffHz canónico S3K presente');
  assert.ok(tones[0].partials[0].ampEnv4T4L.t1Ms > 0, 'ampEnv4T4L S3K presente');

  const block = manifest.akaiS3K as AkaiS3KBankBlock;
  assert.equal(block.engineTypeId, 'akai_s3k_synth');
  assert.equal((block.zones as AkaiS3KZoneMeta[])[0].waveId.startsWith('w_'), true);
});
