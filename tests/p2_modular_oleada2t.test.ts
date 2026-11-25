import assert from 'node:assert/strict';
import { createZipArchive, serializeCanonicalMapScript, serializeMName } from '@abdsynths/shared/formats/neuron';
import {
  isNeuronBankOrModelInput,
  listNeuronBankModels,
  parseNeuronBankOrModelToPreset,
  type NeuronBankModelSummary,
} from '../src/core/import/neuronBankImporter.ts';
import type { Zone } from '../src/core/types.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/core/import/neuronBankImporter.ts';
const DIR = 'src/core/import/neuronBank';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;

const toArrayBuffer = (u8: Uint8Array): ArrayBuffer => {
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
};

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} neuronBank modules strictly < 200 lines, any-free`);

// 2. La fachada solo re-exporta: ni logica propia ni API perdida.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
assert.equal(/\bfunction\b/.test(shell), false, `${SHELL} must not keep logic after the split`);
for (const symbol of [
  'isNeuronBankOrModelInput',
  'listNeuronBankModels',
  'parseNeuronBankOrModelToPreset',
  'NeuronBankModelSummary',
]) {
  assert.ok(shell.includes(symbol), `${SHELL} lost ${symbol}`);
}
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line facade over 3 functions + 1 type`);

// 3. Deteccion: extension, nombre de script y contenido que no es Neuron.
assert.equal(isNeuronBankOrModelInput('bank.nmmodel', new ArrayBuffer(0)), true);
assert.equal(isNeuronBankOrModelInput('Model.model', new ArrayBuffer(0)), true);
assert.equal(isNeuronBankOrModelInput('MName', toArrayBuffer(serializeMName('PADBANK01'))), true);
assert.equal(
  isNeuronBankOrModelInput('cover.txt', toArrayBuffer(new TextEncoder().encode('hello world'))),
  false
);
assert.equal(isNeuronBankOrModelInput('plain.bin', new ArrayBuffer(4)), false);
console.log('  [OK] 3. Extension, MName signature and non-Neuron inputs classified correctly');

// 4. Listado de un banco ZIP de un solo modelo: nombre de MName y zonas de map.script.
const zone: Zone = {
  id: 'zone_1',
  lowKey: 24,
  rootKey: 48,
  highKey: 72,
  sampleLow: '000001.scape',
  sampleHigh: null,
  detune: 0,
  volume: 0,
  pan: 0,
};
const bankZip = toArrayBuffer(
  createZipArchive([
    { path: 'MName', data: serializeMName('PADBANK01') },
    { path: 'map.script', data: serializeCanonicalMapScript([zone]) },
  ])
);
const summaries: NeuronBankModelSummary[] = await listNeuronBankModels('PadBank.zip', bankZip);
assert.equal(summaries.length, 1, 'single-model bank must list exactly one model');
assert.equal(summaries[0].name, 'PADBANK01');
assert.equal(summaries[0].slot, 0);
assert.equal(summaries[0].regionCount, 1);
assert.match(summaries[0].detail, /^Slot #000 · 1 zone\(s\)$/);
assert.deepEqual(await listNeuronBankModels('not-a-zip.zip', new ArrayBuffer(8)), []);
console.log('  [OK] 4. listNeuronBankModels reads MName + map.script and ignores non-ZIP input');

// 5. Extraccion a preset: una region desde map.script, WAV valido y nombre classic de 11.
const preset = await parseNeuronBankOrModelToPreset('PadBank.zip', bankZip);
assert.equal(preset.format, 'neuron_bank');
assert.equal(preset.presetName, 'PADBANK01');
assert.equal(preset.modelName, 'PADBANK01');
assert.equal(preset.regions.length, 1, 'one active zone must yield one region');
assert.equal(preset.regions[0].rootKey, 48);
assert.equal(preset.regions[0].lowKey, 24);
assert.equal(preset.regions[0].highKey, 72);
assert.equal(preset.regions[0].loopMode, 'no_loop');
const resolvedWav = preset.regions[0].sampleName ?? '';
const wav = preset.audioBuffers.get(resolvedWav);
assert.ok(wav && wav.byteLength > 44, `resolved sample must be a valid WAV (${resolvedWav})`);
assert.match(preset.description ?? '', /^Slot #000 · 1 region\(s\)$/);
console.log('  [OK] 5. parseNeuronBankOrModelToPreset keeps regions, resolved WAV and naming');

// 6. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/core/import/neuronBank/index.ts', 'src/core/import/neuronBank'"
  ),
  'the barrels contract must register the neuronBank barrel'
);
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [file, name] of [
  ['tests/p2_modular_oleada2e.test.ts', 'MAX_LEGACY_OVER_500'],
  ['tests/p2_modular_oleada2j.test.ts', 'MAX_OVER_500'],
  ['tests/p2_modular_oleada2l.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2m.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2n.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2o.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2p.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2q.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2r.test.ts', 'BACKLOG_CEILING'],
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.22 OLEADA 2T MODULAR CHECKS PASSED ===');
