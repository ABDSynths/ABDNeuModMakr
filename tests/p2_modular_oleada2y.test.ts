import assert from 'node:assert/strict';
import {
  NeuronAssetStore,
  type LegacyOriginalSlotBundle,
  type StoredTimeCapsuleRecord,
} from '../src/core/storage/NeuronAssetStore.ts';
import type { Zone } from '../src/core/types.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { createFakeIdb } from './support/fakeIdb.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/core/storage/NeuronAssetStore.ts';
const DIR = 'src/core/storage/neuronAsset';
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} neuron-asset modules strictly < 200 lines, any-free`);

// 2. La fachada conserva la clase y los tipos, sin flujo IndexedDB.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
for (const moved of ['createObjectStore', 'openCursor', 'navigator.storage', 'onupgradeneeded']) {
  assert.equal(shell.includes(moved), false, `${SHELL} must not keep IDB flow (${moved})`);
}
assert.ok(shell.includes('export class NeuronAssetStore'), `${SHELL} lost the class`);
for (const type of ['LegacyOriginalSampleRecord', 'LegacyOriginalSlotBundle', 'StoredTimeCapsuleRecord']) {
  assert.ok(shell.includes(type), `${SHELL} lost the exported type ${type}`);
}
assert.ok(shell.includes('DEFAULT_IDB_OPEN_TIMEOUT_MS'), `${SHELL} lost the timeout constant export`);
console.log(`  [OK] 2. ${lineCount(shell)}-line facade: class + 3 types + timeout constant, no IDB flow`);

// 3. Superficie publica intacta (27 metodos).
const PUBLIC_API = ['isIndexedDbAvailable', 'hydrateFromIndexedDb', 'setRawSource', 'saveRawSource', 'linkPromotedToRawSource', 'resolveRawSampleName', 'getRawSourceSync', 'loadRawSource', 'getAllRawSourcesSync', 'hasRawSource', 'setLegacyOriginalSample', 'getLegacyOriginalSampleSync', 'setLegacyOriginalSlotBundle', 'getLegacyOriginalSlotBundleSync', 'setEnhancedAudio', 'saveEnhancedAudio', 'getEnhancedAudioSync', 'getAllEnhancedAudioSync', 'hasEnhancedAudio', 'setCapsuleRecord', 'saveCapsuleRecord', 'getCapsuleRecordSync', 'loadCapsuleRecord', 'clearSessionAudioLayers', 'clearAll', 'getStorageEstimate', 'getDiagnostics'];
for (const name of PUBLIC_API) {
  assert.equal(typeof (NeuronAssetStore.prototype as unknown as Record<string, unknown>)[name], 'function', `NeuronAssetStore.${name} disappeared`);
}
assert.equal(PUBLIC_API.length, 27);
console.log(`  [OK] 3. ${PUBLIC_API.length} public methods still present`);

// 4. Comportamiento en memoria: alias, clones, capas, diagnósticos y reset.
{
  const rawBytes = new Uint8Array([1, 2, 3, 4]);
  const store = new NeuronAssetStore();
  store.setRawSource('Bass.wav', rawBytes.buffer);
  rawBytes[0] = 99;
  assert.deepEqual([...new Uint8Array(store.getRawSourceSync('Bass.wav')!)], [1, 2, 3, 4], 'raw sources are copied');
  store.linkPromotedToRawSource('Bass_96k.wav', 'Bass.wav');
  store.linkPromotedToRawSource('Bass_96k_2.wav', 'Bass_96k.wav');
  assert.equal(store.resolveRawSampleName('Bass_96k_2.wav'), 'Bass.wav', 'alias chains resolve to the root raw name');
  assert.ok(store.hasRawSource('Bass_96k_2.wav'));
  assert.equal(store.getAllRawSourcesSync().size, 1);

  const scape = new Uint8Array([5, 6]);
  const sphere = new Uint8Array([7]);
  store.setLegacyOriginalSample({ sampleName: 'Bass.wav', scapeBinary: scape, sphereBinary: sphere, origParameterSet: 2, complexity: 3 });
  scape[0] = 0;
  assert.equal(store.getLegacyOriginalSampleSync('Bass_96k.wav')!.scapeBinary[0], 5, 'legacy samples are cloned and alias-aware');

  const zone = { id: 'z1' } as Zone;
  const bundle: LegacyOriginalSlotBundle = { slot: 3, name: 'F', zones: [zone], zoneBinaries: [{ scapeBinary: new Uint8Array([8]), sphereBinary: new Uint8Array([9]) }] };
  store.setLegacyOriginalSlotBundle(bundle);
  zone.id = 'mutated';
  assert.equal(store.getLegacyOriginalSlotBundleSync(3)!.zones[0].id, 'z1', 'slot bundle zones are structured-cloned');

  store.setEnhancedAudio('Bass.wav', new Uint8Array([1, 2]).buffer);
  store.setCapsuleRecord({ slot: 3, modelName: 'F' } as unknown as StoredTimeCapsuleRecord);
  assert.equal((await store.loadCapsuleRecord(3))!.modelName, 'F');

  const diag = store.getDiagnostics();
  assert.deepEqual(
    [diag.rawSourceCount, diag.rawSourceBytes, diag.legacyOriginalCount, diag.legacyOriginalBytes, diag.enhancedAudioCount, diag.enhancedAudioBytes, diag.capsuleCount, diag.totalBytes],
    [1, 4, 2, 5, 1, 2, 1, 11],
    'diagnostics keep the same counts and byte totals',
  );

  store.clearSessionAudioLayers();
  assert.equal(store.getRawSourceSync('Bass.wav'), undefined);
  assert.equal(store.getEnhancedAudioSync('Bass.wav'), undefined);
  assert.equal(store.getLegacyOriginalSampleSync('Bass.wav'), undefined);
  assert.equal(store.getLegacyOriginalSlotBundleSync(3)!.name, 'F', 'slot bundles survive a session reset');
  assert.equal(store.getCapsuleRecordSync(3)!.modelName, 'F', 'capsules survive a session reset');
  await store.clearAll();
  assert.deepEqual([store.getLegacyOriginalSlotBundleSync(3), store.getCapsuleRecordSync(3)], [undefined, undefined]);
}
console.log('  [OK] 4. Alias, cloning, layers, diagnostics and session clear behave as before');

// 5. Write-through real contra un IndexedDB falso (put + hydrate + clear).
{
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  const fake = createFakeIdb();
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: fake.factory });
  try {
    const writer = new NeuronAssetStore();
    await writer.saveRawSource('a.wav', new Uint8Array([1, 2, 3]).buffer);
    await writer.saveEnhancedAudio('a.wav', new Uint8Array([4]).buffer);
    await writer.saveCapsuleRecord({ slot: 7, modelName: 'M' } as unknown as StoredTimeCapsuleRecord);
    writer.setLegacyOriginalSample({ sampleName: 'a.wav', scapeBinary: new Uint8Array([1]), sphereBinary: new Uint8Array([2]), origParameterSet: 1, complexity: 1 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(writer.getDiagnostics().backend, 'indexeddb');

    const reader = new NeuronAssetStore();
    assert.equal(reader.getRawSourceSync('a.wav'), undefined);
    await reader.hydrateFromIndexedDb();
    assert.deepEqual(
      [reader.getRawSourceSync('a.wav')!.byteLength, reader.getEnhancedAudioSync('a.wav')!.byteLength, reader.getLegacyOriginalSampleSync('a.wav')!.sampleName, reader.getCapsuleRecordSync(7)!.modelName],
      [3, 1, 'a.wav', 'M'],
      'hydration restores every layer',
    );

    reader.clearSessionAudioLayers();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const afterReset = new NeuronAssetStore();
    await afterReset.hydrateFromIndexedDb();
    assert.equal(afterReset.getRawSourceSync('a.wav'), undefined, 'raw sources are cleared in IndexedDB');
    assert.equal(afterReset.getCapsuleRecordSync(7)!.modelName, 'M', 'capsules stay persisted');

    await afterReset.clearAll();
    const wiped = new NeuronAssetStore();
    await wiped.hydrateFromIndexedDb();
    assert.deepEqual([wiped.getAllRawSourcesSync().size, wiped.getCapsuleRecordSync(7)], [0, undefined]);
  } finally {
    if (prev) Object.defineProperty(globalThis, 'indexedDB', prev);
    else Reflect.deleteProperty(globalThis, 'indexedDB');
  }
}
console.log('  [OK] 5. Fake IndexedDB: write-through, hydrate and clear keep the same semantics');

// 6. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: `${DIR}/index.ts`, dir: DIR, private: ['index'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/core/storage/neuronAsset/index.ts', 'src/core/storage/neuronAsset', ['index'])"
  ),
  'the barrels contract must register the neuronAsset barrel'
);
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const guard of walk('tests', ['.test.ts']).filter((rel) => /p2_modular_oleada2[ejlmnoqrstuvwx]\.test\.ts$/.test(rel))) {
  const token = guard.endsWith('2e.test.ts') ? 'MAX_LEGACY_OVER_500' : guard.endsWith('2j.test.ts') ? 'MAX_OVER_500' : 'BACKLOG_CEILING';
  assert.ok(read(guard).includes(`const ${token} = ${BACKLOG_CEILING};`), `${guard} must keep ${token} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.28 OLEADA 2Y MODULAR CHECKS PASSED ===');
