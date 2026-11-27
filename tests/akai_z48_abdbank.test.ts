// ─────────────────────────────────────────────────────────
// tests/akai_z48_abdbank.test.ts
//
// Bloque `akaiZ48` de un .abdbank. La fuente es un descriptor JN propio: no se
// lee ROM, no se copian coeficientes y todo lo físico queda `sin medir`.
// ─────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeWavPcm16 } from '../src/core/dsp/WavDecoder.ts';
import { buildCanonicalAbdbank } from '../src/core/abdbank/builder.ts';
import type { AbdbankSampleEntry } from '../src/core/abdbank/types.ts';
import {
  AKAI_Z48_ENGINE_TYPE, AKAI_Z48_KEYGROUPS, AKAI_Z48_TOLERANCE,
  buildAkaiZ48Block, parseAkaiZ48ProgramJson,
  type AkaiZ48BankBlock, type AkaiZ48ProgramSource,
} from '../src/core/abdbank/akaiZ48Bank.ts';
import { loadAkaiZ48ProgramForConversion } from '../cli/export/akaiZ48DiskSource.ts';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../src/formats/ZipArchive.ts';

function makeDescriptor(): Uint8Array {
  const descriptor = {
    block: 'akaiZ48',
    name: 'Z48TEST',
    params: {
      programTune: 62, stretchMode: 2, originalTempo: 100,
      targetTempo: 120, stretchQuality: 2,
    },
    keygroups: [{
      kgLowKey: 48, kgHighKey: 72, kgTune: 60, kgLevel: 90, kgPan: 40,
      kgOutput: 2, kgMuteGroup: 3, kgCrossfade: 25,
      zones: [
        {
          zoneLowKey: 48, zoneHighKey: 72, zoneVelLow: 1, zoneVelHigh: 127,
          sampleName: 'SAMPLE_A', sampleId: 7, zoneFineTune: 60, zoneLevel: 88,
          zonePan: 30, sampleRootNote: 60, sampleBits: 24, sampleChannels: 2,
          sampleRate: 44100, sampleLevel: 80, filterEnvDepth: 10,
          lfoToPitch: 12, lfoToFilter: 14, loop1Start: 100, loop1End: 900,
        },
        { zoneLowKey: 73, zoneHighKey: 84, sampleName: 'MISSING' },
      ],
    }],
    modSlots: [{ source: 1, dest: 2, amount: 50 }],
  };
  return new TextEncoder().encode(JSON.stringify(descriptor));
}

test('Fase 4 Z48: parsea el descriptor propio sin tocar la ROM', () => {
  const program = parseAkaiZ48ProgramJson(makeDescriptor());
  assert.equal(program.name, 'Z48TEST');
  assert.equal(Object.keys(program.params).length, 132);
  assert.equal(program.params.programTune, 62);
  assert.equal(program.params.stretchMode, 2);
  assert.equal(program.keygroups.length, 1);
  const group = program.keygroups[0];
  assert.equal(group.lowKey, 48);
  assert.equal(group.highKey, 72);
  assert.equal(group.zones.length, 2);
  assert.equal(group.zones[0].sampleId, 7);
  assert.equal(group.zones[0].loops[0].start, 100);
  assert.equal(group.zones[1].sampleName, 'MISSING');
  assert.equal(program.modSlots[0].amount, 50);
  assert.ok(Math.abs(group.zones[0].fineCents - 10.60606) < 0.001);
});

test('Fase 4 Z48: rechaza JSON inválido y descriptors de otro bloque', () => {
  assert.throws(() => parseAkaiZ48ProgramJson(new TextEncoder().encode('{')));
  assert.throws(() => parseAkaiZ48ProgramJson(new TextEncoder().encode('{"block":"akaiS3K"}')));
  assert.throws(() => parseAkaiZ48ProgramJson(new TextEncoder().encode('[]')));
});

test('Fase 4 Z48: carga solo `.z48.json`, nunca un JSON genérico', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'abdz48-'));
  try {
    const good = join(dir, 'preset.z48.json');
    const other = join(dir, 'preset.json');
    writeFileSync(good, makeDescriptor());
    writeFileSync(other, makeDescriptor());
    assert.equal(await loadAkaiZ48ProgramForConversion(good) !== undefined, true);
    assert.equal(await loadAkaiZ48ProgramForConversion(other), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Fase 4 Z48: el bloque declara sin medir y cuenta samples ausentes', () => {
  const program = parseAkaiZ48ProgramJson(makeDescriptor());
  const block = buildAkaiZ48Block(program, new Map([['SAMPLE_A.wav', 'w_z48_a']]));
  assert.equal(block.engineTypeId, AKAI_Z48_ENGINE_TYPE);
  assert.equal(block.schemaVersion, 1);
  assert.equal(block.calibration.measured, false);
  assert.equal(block.calibration.tolerance, AKAI_Z48_TOLERANCE);
  assert.equal(block.provenance.copiedCoefficients, false);
  assert.equal(block.provenance.stretchDeclared, true);
  // `geometry` describe el programa convertido; la capacidad del motor es 128.
  assert.equal(AKAI_Z48_KEYGROUPS, 128);
  assert.equal(block.geometry.keygroups, 1);
  assert.equal(block.geometry.zonesPerKeygroup, 4);
  assert.equal(block.geometry.loops, 8);
  assert.equal(block.geometry.voices, 64);
  assert.equal(block.geometry.timeStretch, true);
  assert.equal(block.zones.length, 2);
  assert.equal(block.missingSamples, 1);
  assert.equal(block.zones[0].waveId, 'w_z48_a');
  assert.equal(block.zones[1].waveId, '');
  assert.ok(block.stateJson.includes('"engine":"akai_z48_synth"'));
  assert.ok(block.stateJson.includes('"stretchMode":2'));
  assert.ok(block.stateJson.includes('"kg0.tune":60'));
  assert.ok(block.stateJson.includes('"kg0.z0.loop1Start":100'));
  assert.ok(block.stateJson.includes('"kg0.z0.zoneFineTune":60'));
  assert.ok(block.stateJson.includes('"mod0.amount":0.5051'));
});

test('Fase 4 Z48: round-trip .abdbank con bloque akaiZ48', async () => {
  const program: AkaiZ48ProgramSource = parseAkaiZ48ProgramJson(makeDescriptor());
  const wav = encodeWavPcm16([new Float32Array(64).fill(0.1)], 44100);
  const samples: AbdbankSampleEntry[] = [{
    name: 'SAMPLE_A.wav', data: new Uint8Array(wav), rootKey: 60,
    lowKey: 48, highKey: 84, lowVelocity: 1, highVelocity: 127,
  }];
  const built = buildCanonicalAbdbank(samples, {
    bankName: 'Synthetic Z48',
    targetHardwareFamily: 'Akai Z4/Z8/MPC4000 Clean-Room Compatible',
    manifestExtra: ({ sampleNameToWaveId }) => ({ akaiZ48: buildAkaiZ48Block(program, sampleNameToWaveId) }),
  });
  const index = indexZipArchiveCapped(built.zipBytes);
  const bytes = await extractZipEntryCapped(built.zipBytes, index[0]);
  const manifest = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  const block = manifest.akaiZ48 as AkaiZ48BankBlock;
  assert.equal(block.engineTypeId, 'akai_z48_synth');
  assert.equal(block.geometry.timeStretch, true);
  assert.equal((block.zones[0] as { waveId: string }).waveId.startsWith('w_'), true);
});
