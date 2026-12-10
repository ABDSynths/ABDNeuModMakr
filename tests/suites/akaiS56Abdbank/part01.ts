// ─────────────────────────────────────────────────────────
// tests/suites/akaiS56Abdbank/part01.ts
//
// Fase 4 del port S5000/S6000: conversión .AKP/WAV -> .abdbank.
// Fixtures sintéticos: ningún byte de la ROM ni del hardware real.
// ─────────────────────────────────────────────────────────

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  parseAkpProgram,
  writeAkpProgram,
  type AkpProgram,
  type AkpKeygroup,
} from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiAkpFormat.ts';
import { encodeWavPcm16 } from '../../../src/core/dsp/WavDecoder.ts';
import { buildCanonicalAbdbank } from '../../../src/core/abdbank/builder.ts';
import type { AbdbankSampleEntry } from '../../../src/core/abdbank/types.ts';
import {
  assertAkaiSampleRates,
  buildAkaiS56Block,
  extractAkaiS56PhysicalPatch,
  mapAkpZones,
  mapPlaybackMode,
  AKAI_S56_LOOP_GUARD_FRAMES,
} from '../../../src/core/abdbank/akaiS56Bank.ts';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../../../src/formats/ZipArchive.ts';
import { loadSamplerInput } from '../../../cli/intake/loadInput.ts';

function zone(sampleName: string, lowVel: number, highVel: number, playbackMode: number) {
  return {
    sampleName,
    lowVel,
    highVel,
    fineTune: 0,
    semitoneTune: 0,
    filterOffset: 0,
    pan: 0,
    playbackMode,
    output: 0,
    zoneLevel: 0,
    keyTrack: true,
    velToStart: 0,
  };
}

function keygroup(index: number, count = 2): AkpKeygroup {
  return {
    lowKey: 21 + Math.min(index, 100),
    highKey: 24 + Math.min(index, 100),
    semitoneTune: 0,
    fineTune: index % 5,
    pitchMod1: 0,
    pitchMod2: 0,
    ampMod: 0,
    zoneXfade: false,
    muteGroup: index % 8,
    ampAttack: 10 + index,
    ampDecay: 40,
    ampRelease: 25,
    ampSustain: 80,
    filterMode: 1,
    filterCutoff: 70,
    filterResonance: 6,
    filterKeyTrack: 100,
    filtAttack: 12,
    filtDecay: 30,
    filtRelease: 20,
    filtSustain: 60,
    filtEnvDepth: 0,
    zones: Array.from({ length: count }, (_, z) =>
      zone(`sample_${index}_${z}.wav`, z === 0 ? 1 : 64, z === 0 ? 63 : 127, z === 0 ? 2 : 3)),
  };
}

function fixtureProgram(keygroups = 2): AkpProgram {
  return {
    name: 'SyntheticS56',
    isZSeries: false,
    loudness: 90,
    semitoneTune: 0,
    fineTune: 3,
    keygroups: Array.from({ length: keygroups }, (_, i) => keygroup(i)),
  };
}

function wav(rate: number): ArrayBuffer {
  return encodeWavPcm16([new Float32Array(256).fill(0.25)], rate);
}

test('Fase 4.1: mapping Akai playbackMode y filterType es propio y acotado', () => {
  assert.equal(mapPlaybackMode(0), 0);
  assert.equal(mapPlaybackMode(1), 0);
  assert.equal(mapPlaybackMode(2), 1);
  assert.equal(mapPlaybackMode(3), 2);
  assert.equal(mapPlaybackMode(4), 1);
  assert.equal(mapPlaybackMode(6), 1);
});

test('Fase 4.2: round-trip .AKP sintético conserva envolventes, filtro y mute group', () => {
  const original = fixtureProgram();
  const roundTrip = parseAkpProgram(writeAkpProgram(original));
  const ids = new Map(
    roundTrip.keygroups.flatMap((kg) => kg.zones.map((z) => [z.sampleName, `w_${z.sampleName}`] as const))
  );

  const block = buildAkaiS56Block(roundTrip, ids);
  const state = JSON.parse(block.stateJson) as Record<string, number>;

  assert.equal(block.engineTypeId, 'akai_s56_synth');
  assert.equal(block.loopGuardFrames, AKAI_S56_LOOP_GUARD_FRAMES);
  assert.equal(block.provenance.measuredHardware, false);
  assert.equal(state.ampAttack, 10);
  assert.equal(state.filterCutoff, undefined);
  assert.equal(state.cutoffFreq, 70);
  assert.equal(state.resonance, 50, '6/12 -> 50%');
  assert.equal(state.filterType, 0, '4-pole LP -> LPF');
  assert.equal(block.zones.length, 4);
  assert.equal(block.zones[0].lowVel, 1);
  assert.equal(block.zones[0].highVel, 63);
  assert.equal(block.zones[1].lowVel, 64);
  assert.equal(block.zones[1].highVel, 127);
  assert.equal(block.zones[0].muteGroup, 0);
  assert.equal(block.zones[1].playbackMode, 2);
});

test('Fase 4.3: 99 zonas máximo, notas 21..127, velocidades 1..127', () => {
  const program = fixtureProgram(100);
  const ids = new Map<string, string>();
  for (const kg of program.keygroups)
    for (const z of kg.zones) ids.set(z.sampleName, `w_${z.sampleName}`);

  const { zones, skipped } = mapAkpZones(program, ids);
  assert.equal(zones.length, 99);
  assert.ok(skipped > 0, 'el exceso se cuenta, no se calla');
  for (const z of zones) {
    assert.ok(z.lowKey >= 21 && z.highKey <= 127);
    assert.ok(z.lowVel >= 1 && z.highVel <= 127);
    assert.ok(z.lowVel <= z.highVel);
    assert.equal(z.index, zones.indexOf(z));
  }
});

test('Fase 4.4: tasas de muestreo Akai 44,1/48 kHz; cualquier otra se rechaza', () => {
  const buffers = new Map([
    ['a.wav', wav(44100)],
    ['b.wav', wav(48000)],
  ]);
  assert.doesNotThrow(() => assertAkaiSampleRates(buffers));
  assert.throws(
    () => assertAkaiSampleRates(new Map([['bad.wav', wav(22050)]])),
    /44100 or 48000/
  );
});

test('Fase 4.5: round-trip .abdbank con bloque akaiS56 y manifest compacto primero', async () => {
  const program = fixtureProgram();
  const audio = new Map<string, ArrayBuffer>();
  const samples: AbdbankSampleEntry[] = [];
  for (const kg of program.keygroups) {
    for (const z of kg.zones) {
      const buffer = wav(44100);
      audio.set(z.sampleName, buffer);
      samples.push({
        name: z.sampleName,
        data: new Uint8Array(buffer),
        rootKey: Math.round((kg.lowKey + kg.highKey) / 2),
        lowKey: kg.lowKey,
        highKey: kg.highKey,
        lowVelocity: z.lowVel,
        highVelocity: z.highVel,
      });
    }
  }

  const built = buildCanonicalAbdbank(samples, {
    bankName: 'Synthetic Akai',
    bankId: 'synthetic_akai',
    targetHardwareFamily: 'Akai S5000 / S6000 Clean-Room Compatible',
    physicalPatchTemplate: extractAkaiS56PhysicalPatch(program),
    manifestExtra: ({ sampleNameToWaveId }) => ({
      akaiS56: buildAkaiS56Block(program, sampleNameToWaveId),
    }),
  });

  const index = indexZipArchiveCapped(built.zipBytes);
  assert.equal(index[0].path, 'manifest.json');
  const manifestBytes = await extractZipEntryCapped(built.zipBytes, index[0]);
  const manifestText = new TextDecoder().decode(manifestBytes);
  assert.ok(!manifestText.includes('\n'), 'manifest.json es compacto');
  const manifest = JSON.parse(manifestText) as Record<string, unknown>;
  assert.equal(manifest.schemaVersion, '1.0.0');
  assert.equal(manifest.formatId, 'abd_structured_rompler');

  const tones = manifest.tones as Array<{ partials: Array<{ cutoffHz: number; ampEnv4T4L: { t1Ms: number } }> }>;
  assert.ok(tones && tones.length > 0);
  assert.ok(tones[0].partials[0].cutoffHz > 500, 'cutoffHz canónico presente');
  assert.ok(tones[0].partials[0].ampEnv4T4L.t1Ms > 0, 'ampEnv4T4L presente');

  const block = manifest.akaiS56 as ReturnType<typeof buildAkaiS56Block>;
  assert.equal(block.engineTypeId, 'akai_s56_synth');
  assert.equal(block.loopGuardFrames, 15);
  assert.equal(block.zones.length, 4);
  assert.ok(block.zones.every((z) => /^w_\d{4}$/.test(z.waveId)));
  assert.equal(Object.keys(block.zones[0]).length >= 9, true);
  void audio;
});

test('Fase 4.6: el intake empareja los WAV hermanos del .AKP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'akai_s56_intake_'));
  try {
    const program = fixtureProgram(1);
    writeFileSync(join(dir, 'SyntheticS56.akp'), writeAkpProgram(program));
    for (const z of program.keygroups[0].zones)
      writeFileSync(join(dir, z.sampleName), Buffer.from(wav(48000)));

    const preset = await loadSamplerInput(join(dir, 'SyntheticS56.akp'));
    assert.equal(preset.format, 'akai_disk');
    assert.equal(preset.regions.length, 2);
    assert.equal(preset.audioBuffers.size, 2, 'los dos WAV hermanos se resolvieron');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
