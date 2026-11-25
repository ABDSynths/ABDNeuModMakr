import assert from 'node:assert/strict';
import { createInitialSession } from '../src/core/sessionFactory.ts';
import { ImportHandlers, type ImportContext } from '../src/app/importHandlers.ts';
import type { CoreService } from '../src/core/CoreService.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/app/importHandlers.ts';
const DIR = 'src/app/import/handlers';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} import-handler modules strictly < 200 lines, any-free`);

// 2. La fachada conserva solo la clase y el tipo de contexto.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
for (const moved of ['withLoading(', 'toast(', 'transcodeAnyAudioToWavBuffer(', "createElement('input')"]) {
  assert.equal(shell.includes(moved), false, `${SHELL} must not keep flow logic (${moved})`);
}
assert.ok(shell.includes('export class ImportHandlers'), `${SHELL} lost the class`);
assert.ok(shell.includes("export type { ImportContext }"), `${SHELL} lost the exported ImportContext type`);
console.log(`  [OK] 2. ${lineCount(shell)}-line facade: class + ImportContext, no flow logic`);

// 3. Superficie publica intacta (18 metodos).
const PUBLIC_API = [
  'bindGlobalDragAndDrop',
  'getLibraryEntries',
  'handleDroppedFiles',
  'importFromDirectoryHandle',
  'importFromWebkitFileList',
  'importMixedFilesOrZip',
  'loadSampleFileIntoRegion',
  'loadSampleFileIntoZone',
  'pickLibraryModel',
  'refreshNeuronDbFolder',
  'scanSoundPresets',
  'triggerAudioImport',
  'triggerConfigureNeuronDbFolder',
  'triggerFolderImport',
  'triggerModelImport',
  'triggerModelFolderImport',
  'triggerOpenSession',
  'triggerSamplerImport',
] as const;
for (const name of PUBLIC_API) {
  assert.equal(typeof (ImportHandlers.prototype as unknown as Record<string, unknown>)[name], 'function', `ImportHandlers.${name} disappeared`);
}
assert.equal(PUBLIC_API.length, 18);
console.log(`  [OK] 3. ${PUBLIC_API.length} public methods still present`);

// 4. Comportamiento base: drop vacio y rescaneo sin fuente.
{
  const session = createInitialSession('T');
  const handlers = new ImportHandlers({
    core: { getSession: () => session, loadBank: async () => ({ presets: [] }) } as unknown as CoreService,
    session,
    selectedZoneId: session.zones[0].id,
    log: () => undefined,
    refresh: () => undefined,
    bank: {},
    neuronDb: {},
  } as unknown as ImportContext);
  await handlers.handleDroppedFiles({ length: 0 } as unknown as FileList);
  assert.deepEqual(handlers.getLibraryEntries(), []);
  assert.equal(await handlers.refreshNeuronDbFolder(), null);
  handlers.pickLibraryModel(1);
}
console.log('  [OK] 4. Empty drop, empty library and source-less refresh behave as before');

// 5. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/app/import/handlers/index.ts', 'src/app/import/handlers'"
  ),
  'the barrels contract must register the import handlers barrel'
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
  ['tests/p2_modular_oleada2w.test.ts', 'BACKLOG_CEILING'],
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 5. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.27 OLEADA 2X MODULAR CHECKS PASSED ===');
