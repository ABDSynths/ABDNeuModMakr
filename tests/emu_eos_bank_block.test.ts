import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildEmuEosBlock, EOS_CORD_COUNT, EOS_CORD_DESTINATION_NAMES, EOS_CORD_SOURCE_NAMES, EOS_ENGINE_TYPE, EOS_TOLERANCE } from '../src/core/abdbank/emuEosBank.ts';
import type { ParsedSamplerPreset } from '../src/core/import/rawSamplerParsers.ts';
import { parseE3Bank } from '../vendor/@abdsynths/shared/Code/SamplerFormats/E3BankParser.ts';

const setU8 = (b: Uint8Array, o: number, v: number): void => { b[o] = v & 0xff; };
const setU32 = (b: Uint8Array, o: number, v: number): void => {
  for (let i = 0; i < 4; ++i) b[o + i] = (v >>> (8 * i)) & 0xff;
};
const put = (b: Uint8Array, o: number, s: string): void => { for (const [i, c] of [...s].entries()) b[o + i] = c.charCodeAt(0); };

/** Banco E3B mínimo con dos zonas sobre la misma muestra. */
function makeE3Bank(): Uint8Array {
  const b = new Uint8Array(0x1000);
  const p = 0x074a;
  const s = 0x0900;
  const bias = 0x1a6fe;
  const first = bias;
  const next = first + 0x100;
  put(b, 0, 'EMULATOR THREE ');
  setU32(b, 0x6c, first);
  for (let i = 1; i <= 100; ++i) setU32(b, 0x6c + i * 4, next);
  setU32(b, 0x204, 0x400000 + (s - (p + 1 + next - bias)));
  put(b, p, 'EIII Preset');
  for (const [o, v] of [[45, 20], [46, 80], [47, 81], [53, 1]] as const) setU8(b, p + o, v);
  for (let k = 0; k < 88; ++k) setU8(b, p + 54 + k, 0xff);
  setU8(b, p + 114, 0);
  const nz = p + 142;
  for (const [o, v] of [[2, 0], [3, 1]] as const) setU8(b, nz + o, v);
  for (let z = 0; z < 2; ++z) {
    const o = nz + 4 + z * 48;
    for (const [d, v] of [[0, 60], [1, 1], [40, 100], [44, 64]] as const) setU8(b, o + d, v);
  }
  put(b, s, 'EIII Sample');
  setU32(b, s + 20, 92);
  setU32(b, s + 28, 98);
  setU32(b, s + 52, 44100);
  setU8(b, s + 58, 0x20);
  return b;
}

describe('E-mu EOS / E5P1 data-only .abdbank block', () => {
  const preset = {
    format: 'emu_disk',
    formatLabel: 'E-mu EOS (Emulator IV) Bank',
    presetName: 'E5P1 Import',
    modelName: 'E5P1_Import',
    detectedCategory: 'keys',
    suggestedParameterSet: 7,
    polyphony: 24,
    regions: [
      {
        id: 'e4_reg_1', sampleName: 'Kick_C1', samplePath: 'Kick_C1.wav',
        rootKey: 36, lowKey: 24, highKey: 47, lowVel: 1, highVel: 127,
        detuneCents: -145, volumeDb: -6, pan: 12,
        loopMode: 'loop_continuous', loopStart: 32, loopEnd: 1023,
      },
      {
        id: 'e4_reg_2', sampleName: 'Snare_D2', samplePath: 'Snare_D2.wav',
        rootKey: 62, lowKey: 48, highKey: 72, lowVel: 1, highVel: 127,
        detuneCents: 0, volumeDb: 0, pan: -8,
        loopMode: 'no_loop', loopStart: 0, loopEnd: 512,
      },
    ],
    audioBuffers: new Map<string, ArrayBuffer>(),
  } as unknown as ParsedSamplerPreset;

  it('1. Convierte regiones E5P1 a zonas con waveId deduplicado', () => {
    const block = buildEmuEosBlock(preset, new Map([['Kick_C1', 'w_kick'], ['Snare_D2', 'w_snare']]), 'e4p1');
    const [z0, z1] = block.zones;
    assert.deepEqual(
      [block.engineTypeId, block.schemaVersion, block.measuredHardware, block.tolerance,
       block.sourceFormat, block.zones.length, z0?.waveId, z1?.waveId, z0?.lowKey, z0?.highKey,
       z0?.rootKey, z0?.coarseTune, z0?.fineTuneCents, z0?.volumeDb, z0?.pan50, z0?.loop,
       z1?.loop, z0?.layer, z0?.flags, z1?.layer],
      [EOS_ENGINE_TYPE, 1, false, EOS_TOLERANCE, 'e4p1', 2, 'w_kick', 'w_snare', 24, 47,
       36, -1, -45, -6, 12, true, false, 0, 0, 0],
    );
  });

  it('2. Declara estado derivado y procedencia sin medir', () => {
    const block = buildEmuEosBlock(preset, new Map(), 'e5p1');
    const state = JSON.parse(block.stateJson) as Record<string, number>;
    assert.deepEqual(
      [state.voicePolyphony, state.filterCutoffHz, state.auxEnvDepth, state.ampA1Rate,
       block.provenance.measuredHardware, block.provenance.tolerance, block.provenance.sourceFormat],
      [24, 8500, 0, 34, false, 'sin medir', 'e5p1'],
    );
  });

  it('3. Perfil EIII conserva capas y procedencia al alimentar el bloque EOS', () => {
    const parsed = parseE3Bank(makeE3Bank(), 'EIIIBank', 0);
    const waves = new Map<string, string>();
    for (const name of parsed.audioBuffers.keys()) waves.set(name, `w_${waves.size + 1}`);
    const block = buildEmuEosBlock(parsed, waves, 'e3b');
    const [z0, z1] = block.zones;
    assert.deepEqual(
      [block.sourceFormat, block.provenance.sourceFormat, block.zones.length, z0?.waveId, z0?.rootKey,
       z0?.lowVel, z0?.highVel, z1?.lowVel, z1?.highVel, z0?.layer, z1?.layer,
       block.zones.every(z => z.flags === 0), block.zones.every(z => Number.isFinite(z.velToLevel)),
       block.zones.every(z => Number.isFinite(z.velToCutoff)), block.measuredHardware, block.tolerance],
      ['e3b', 'e3b', 2, 'w_1', 81, 20, 80, 81, 127, 0, 1, true, true, true, false, 'sin medir'],
    );
  });

  it('4. Emite 24 cords neutros sin inferir rutas del contenedor', () => {
    const block = buildEmuEosBlock(preset, new Map());
    assert.deepEqual(
      [block.cords.length, block.cords.map(c => c.slot),
       block.cords.every(c => c.source === 0 && c.destination === 0 && c.amount === 0),
       block.measuredHardware],
      [EOS_CORD_COUNT, Array.from({ length: EOS_CORD_COUNT }, (_, i) => i), true, false],
    );
  });

  it('5. Sanitiza cords y publica la matriz documentada sin promover ids a hardware', () => {
    const block = buildEmuEosBlock(preset, new Map(), 'e5p1', [
      { slot: 0, source: 2, destination: 8, amount: 2 },
      { slot: 23, source: 200, destination: 11, amount: 1 },
      { slot: 24, source: 2, destination: 8, amount: 1 },
      { slot: 5, source: 2, destination: 200, amount: 1 },
      { slot: 1, source: 6, destination: 19, amount: -0.5 },
    ]);
    assert.deepEqual(
      [block.cords[0], block.cords[23], block.cords[5], block.cords[1], block.cords[24],
       block.provenance.measuredHardware, EOS_CORD_SOURCE_NAMES[6], EOS_CORD_SOURCE_NAMES[200],
       EOS_CORD_DESTINATION_NAMES[19], EOS_CORD_DESTINATION_NAMES[200], block.tolerance],
      [{ slot: 0, source: 2, destination: 8, amount: 1 },
       { slot: 23, source: 0, destination: 0, amount: 0 },
       { slot: 5, source: 0, destination: 0, amount: 0 },
       { slot: 1, source: 6, destination: 19, amount: -0.5 },
       undefined, false, 'ReleaseVelocity', undefined, 'SampleStart', undefined, 'sin medir'],
    );
  });
});
