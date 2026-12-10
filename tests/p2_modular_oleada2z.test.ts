import assert from 'node:assert/strict';
import {
  ZipExpansionBudgetError,
  expandNestedZipBuffer,
  maybeOpenTriageGate,
  readMixedDirectoryHandleForTriage,
} from '../src/app/import/triageOps.ts';
import type { TriageOpsContext } from '../src/app/import/types.ts';
import { createZipArchive } from '../src/formats/ZipArchive.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/app/import/triageOps.ts';
const DIR = 'src/app/import/triage';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;
const BACKLOG_GUARDS: ReadonlyArray<readonly [string, string]> = [
  ['tests/p2_modular_oleada2e.test.ts', 'MAX_LEGACY_OVER_500'],
  ['tests/p2_modular_oleada2j.test.ts', 'MAX_OVER_500'],
  ...['2l', '2m', '2n', '2o', '2p', '2q', '2r', '2s', '2t', '2u', '2v', '2w', '2x', '2y'].map(
    (wave) => [`tests/p2_modular_oleada${wave}.test.ts`, 'BACKLOG_CEILING'] as const
  ),
];

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);

// 1. Modulos del directorio: < 200 lineas, cero `any` y ningun ciclo hacia la fachada.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
  assert.equal(text.includes('triageOps.ts'), false, `${rel} must not import back from the facade`);
}
console.log(`  [OK] 1. ${modules.length} triage modules strictly < 200 lines, any-free, no facade cycle`);

// 2. La fachada solo re-exporta: ni flujo de importacion ni expansion propia.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
for (const moved of ['withLoading(', 'toast(', 'parseZipArchiveCapped(', 'new MultiAssetTriageModal', 'async function']) {
  assert.equal(shell.includes(moved), false, `${SHELL} must not keep flow logic (${moved})`);
}
assert.ok(shell.includes("from './triage/index.ts'"), `${SHELL} lost the internal barrel`);
for (const name of ['maybeOpenTriageGate', 'expandNestedZipBuffer', 'readMixedDirectoryHandleForTriage', 'ZipExpansionBudgetError', 'ZipExpansionBudget']) {
  assert.ok(shell.includes(name), `${SHELL} lost the export ${name}`);
}
console.log(`  [OK] 2. ${lineCount(shell)}-line facade: re-exports only, no flow logic`);

// 3. Superficie publica intacta: tres flujos + el error propio del presupuesto.
assert.equal(typeof maybeOpenTriageGate, 'function');
assert.equal(typeof expandNestedZipBuffer, 'function');
assert.equal(typeof readMixedDirectoryHandleForTriage, 'function');
const budgetError = new ZipExpansionBudgetError('limit');
assert.ok(budgetError instanceof ZipExpansionBudgetError, 'ZipExpansionBudgetError must be throwable');
assert.ok(budgetError instanceof Error, 'the budget error must stay an Error');
console.log('  [OK] 3. 3 public flows and the budget error class preserved');

// 4. Expansion ZIP real: anidados honestos intactos y presupuesto agotado aparte.
{
  const inner = createZipArchive([{ path: 'a.txt', data: enc('hello-a') }]);
  const outer = createZipArchive([
    { path: 'top.txt', data: enc('hello-top') },
    { path: 'n1.zip', data: inner },
  ]);
  const out: { name: string; buffer: ArrayBuffer }[] = [];
  await expandNestedZipBuffer(outer, 'pack', out, 0);
  assert.deepEqual(out.map((f) => f.name).sort(), ['pack/n1/a.txt', 'pack/top.txt'], 'nested zip must expand with prefix');
  await assert.rejects(
    () => expandNestedZipBuffer(outer, 'pack', [], 0, { total: 400 * 1024 * 1024 }),
    (err: unknown) => err instanceof ZipExpansionBudgetError && /ZIP expansion too large/.test(err.message),
    'an exhausted budget must throw its own error, not swallow the file'
  );
}
console.log('  [OK] 4. Nested ZIP expansion keeps honest files and rejects an exhausted budget');

// 5. DirectoryHandle: sin contenedor no hay triage; con un .zip se expande.
{
  // Doble de File con los metadatos que el preflight consulta antes de leer el
  // resto: `size` y `slice(0, 64).arrayBuffer()`. Sin ellos la compuerta cae en
  // su rama `too-small`, descarta el fichero y la función devuelve `undefined`.
  // Se construye a mano (no `new File`) porque `File` global llega en Node 20 y
  // el paquete declara `node >= 18`.
  const fakeFile = (name: string, bytes: Uint8Array): File => {
    const copy = Uint8Array.from(bytes);
    const buffer = copy.buffer as ArrayBuffer;
    return {
      name,
      size: copy.byteLength,
      slice: (start: number, end: number) => ({
        arrayBuffer: async () => buffer.slice(start, end),
      }),
      arrayBuffer: async () => buffer.slice(0),
    } as unknown as File;
  };
  type FakeEntry = { name: string; kind: 'file'; getFile: () => Promise<File> };
  const file = (name: string, bytes: Uint8Array): FakeEntry => ({
    name,
    kind: 'file',
    getFile: async () => fakeFile(name, bytes),
  });
  const dir = (entries: FakeEntry[]): FileSystemDirectoryHandle =>
    ({
      values: () => (async function* () { for (const e of entries) yield e; })(),
    }) as unknown as FileSystemDirectoryHandle;

  assert.equal(
    await readMixedDirectoryHandleForTriage(dir([file('kick.wav', enc('x')), file('.DS_Store', enc('y'))])),
    null,
    'a folder without containers must not open the gate'
  );
  const packed = createZipArchive([
    { path: 'a.wav', data: enc('a') },
    { path: 'b.wav', data: enc('b') },
  ]);
  const expanded = await readMixedDirectoryHandleForTriage(dir([file('pack.zip', packed)]));
  assert.deepEqual(expanded?.map((f) => f.name).sort(), ['pack/a.wav', 'pack/b.wav']);
}
console.log('  [OK] 5. DirectoryHandle: container-less folders skipped, nested .zip expanded');

// 6. La puerta sigue cortando antes de abrir modal con menos de dos ficheros.
assert.equal(
  await maybeOpenTriageGate({} as TriageOpsContext, [{ name: 'only.wav', buffer: new ArrayBuffer(1) }], 'x', 'samples', 'audio'),
  false,
  'a single expanded file must not open the triage gate'
);
console.log('  [OK] 6. Gate short-circuits below two expanded files');

// 7. Barrel cubierto y registrado; techos >= 500 intactos (no se tocan en esta oleada).
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index', 'batch', 'single', 'sf2Single', 'sfzSingle', 'definitionSingle'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes("B('src/app/import/triage/index.ts', 'src/app/import/triage'"),
  'the barrels contract must register the triage barrel'
);
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must never reach the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [file, name] of BACKLOG_GUARDS) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 7. Barrel registered; >= 500 backlog still ${over500.length} with ${BACKLOG_GUARDS.length} guards untouched`);
console.log('=== ALL P2.29 OLEADA 2Z MODULAR CHECKS PASSED ===');
