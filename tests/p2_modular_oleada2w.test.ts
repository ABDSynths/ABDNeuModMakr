import assert from 'node:assert/strict';
import {
  FACTORY_DRUM_MAP_PRESETS,
  extractDrumMapFromManualTextDeterministic,
  getDrumMapFormatSpecificationHelpText,
  parseDrumHitMapFile,
  resolveMidiNoteToken,
} from '../src/core/autoSampler/drumMapParser.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/core/autoSampler/drumMapParser.ts';
const DIR = 'src/core/autoSampler/drumMap';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} drumMap modules strictly < 200 lines, any-free`);

// 2. Fachada sin logica y superficie publica exacta.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
assert.equal(/\bfunction\b/.test(shell), false, `${SHELL} must not keep logic after the split`);
assert.ok(shell.includes("export * from './drumMap/index.ts';"), `${SHELL} must re-export the barrel`);
const api = Object.keys(FACTORY_DRUM_MAP_PRESETS).length;
assert.deepEqual(
  Object.keys(await import('../src/core/autoSampler/drumMapParser.ts')).sort(),
  [
    'FACTORY_DRUM_MAP_PRESETS',
    'extractDrumMapFromManualTextDeterministic',
    'getDrumMapFormatSpecificationHelpText',
    'parseDrumHitMapFile',
    'resolveMidiNoteToken',
  ].sort()
);
assert.deepEqual(Object.keys(FACTORY_DRUM_MAP_PRESETS), [
  'tr808_909',
  'mpc_bank_a',
  'elektron_8track',
  'roland_gs_mc303',
  'yamaha_xg_cs2x',
  'korg_n5_ai2',
]);
console.log(`  [OK] 2. ${lineCount(shell)}-line facade, 5 runtime exports and ${api} factory presets`);

// 3. Tokens de nota.
assert.equal(resolveMidiNoteToken('36'), 36);
assert.equal(resolveMidiNoteToken(127.4), 127);
assert.equal(resolveMidiNoteToken('C1'), 24);
assert.equal(resolveMidiNoteToken('F#2'), 42);
assert.equal(resolveMidiNoteToken('Bb3'), 58);
assert.equal(resolveMidiNoteToken('A9'), null);
assert.equal(resolveMidiNoteToken('x'), null);
console.log('  [OK] 3. Note tokens resolve like before');

// 4. Parseo de los tres formatos, con dedupe y orden por nota.
const txt = parseDrumHitMapFile('36, Kick Sub\n38: Snare\n42, Closed Hat, 1\nbad line', 'kit.txt');
assert.equal(txt.name, 'kit');
assert.equal(txt.channel, 10);
assert.deepEqual(txt.hits.map((h) => [h.midiNote, h.name]), [[36, 'Kick Sub'], [38, 'Snare'], [42, 'Closed Hat']]);
assert.equal(txt.hits[2].muteGroup, 1);
assert.equal(txt.warnings.length, 1);

const json = parseDrumHitMapFile(
  JSON.stringify({ kitName: 'Kit A', hits: [{ note: 38, name: 'Snare' }, { note: 36, name: 'Kick', muteGroup: 1 }] }),
  'kit.json'
);
assert.equal(json.kitName, 'Kit A');
assert.deepEqual(json.hits.map((h) => h.midiNote), [36, 38]);
assert.equal(json.hits[0].muteGroup, 1);

const yaml = parseDrumHitMapFile(
  'kitName: YAML Kit\nchannel: 9\nhits:\n  - note: 36\n    name: Kick\n  - note: 42\n    name: Closed Hat\n    muteGroup: 1\n',
  'kit.yaml'
);
assert.equal(yaml.name, 'YAML Kit');
assert.equal(yaml.channel, 9);
assert.deepEqual(yaml.hits.map((h) => [h.midiNote, h.muteGroup ?? 0]), [[36, 0], [42, 1]]);

const empty = parseDrumHitMapFile('   ', 'empty.txt');
assert.equal(empty.hits.length, 0);
assert.equal(empty.warnings[0], 'El archivo está vacío.');
console.log('  [OK] 4. TXT / JSON / YAML parse, dedupe, sort and empty warnings');

// 5. Extractor determinista de manuales: empareja hi-hats en muteGroup 1.
const manual = extractDrumMapFromManualTextDeterministic('36 Bass Drum 1 | 38 Acoustic Snare | 42 Closed Hi-Hat | 46 Open Hi-Hat');
assert.deepEqual(manual.hits.map((h) => h.midiNote), [36, 38, 42, 46]);
assert.equal(manual.hits[2].muteGroup, 1);
assert.equal(manual.hits[3].muteGroup, 1);
assert.equal(extractDrumMapFromManualTextDeterministic('nada útil').hits.length, 0);
assert.equal(getDrumMapFormatSpecificationHelpText().includes('# 2) FORMATO .JSON'), true);
console.log('  [OK] 5. Manual extractor choke pairing and help text intact');

// 6. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index', 'hits', 'json', 'txt', 'yaml'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/core/autoSampler/drumMap/index.ts', 'src/core/autoSampler/drumMap'"
  ),
  'the barrels contract must register the drumMap barrel'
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
  ['tests/p2_modular_oleada2s.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2t.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2u.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2v.test.ts', 'BACKLOG_CEILING'],
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.26 OLEADA 2W MODULAR CHECKS PASSED ===');
