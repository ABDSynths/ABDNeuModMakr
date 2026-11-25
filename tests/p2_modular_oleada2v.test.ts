import assert from 'node:assert/strict';
import {
  MUSICIAN_TERMS,
  fromBatchPreflightSummary,
  fromImportPreflightReport,
  fromRawSamplerPreflightReport,
  renderCommonPreflightGate,
} from '../src/ui/preflightGateView.ts';
import { setAppLocale } from '../src/core/i18n.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/ui/preflightGateView.ts';
const DIR = 'src/ui/preflightGate';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} preflightGate modules strictly < 200 lines, any-free`);

// 2. La fachada no conserva logica y sigue siendo la unica superficie publica.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
assert.equal(/\bfunction\b|\bconst MUSICIAN_TERMS\b/.test(shell), false, `${SHELL} must not keep logic`);
assert.ok(shell.includes("export * from './preflightGate/index.ts';"), `${SHELL} must re-export the barrel`);
for (const symbol of [
  'MUSICIAN_TERMS',
  'fromImportPreflightReport',
  'fromRawSamplerPreflightReport',
  'fromBatchPreflightSummary',
  'renderCommonPreflightGate',
  'CommonPreflightGateModel',
  'RawSamplerFormatMetaInfo',
]) {
  const declared = new RegExp(`export (const|function|interface|type) ${symbol}\\b`);
  assert.ok(modules.some((m) => declared.test(read(m))), `${symbol} vanished from the public API`);
}
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line facade over the unchanged public API`);

// 3. Terminos musicales por idioma.
setAppLocale('es');
assert.equal(MUSICIAN_TERMS.preflightImport, 'Revisión antes de importar (Preflight)');
assert.equal(MUSICIAN_TERMS.bwe, 'Reconstructor de agudos (BWE)');
setAppLocale('en');
assert.equal(MUSICIAN_TERMS.preflightExport, 'Pre-export review (Preflight)');
assert.equal(MUSICIAN_TERMS.noisePrint, 'Noise print of this recording (Noise Print)');
setAppLocale('es');
console.log('  [OK] 3. Musician terms keep both locales');

// 4. Adaptador de lote: mismo modelo y mismo markup.
const batch = fromBatchPreflightSummary({
  totalDiscovered: 3,
  selectedCount: 2,
  totalFiles: 12,
  totalBytesEstimate: 1024000,
  estimatedDurationSec: 16,
  executionProfile: {
    dspAlgorithm: 'enhanced',
    dspAlgorithmLabel: 'Classic Enhanced',
    targetFormat: 'dual',
    targetFormatLabel: 'Dual-Target',
    workingMode: 'extended',
    workingModeLabel: 'Extended Mode',
    aiEngineLabel: 'DSP Only',
    complexityLabel: 'Auto',
    destinationLabel: 'ZIP Archive',
    destinationPathOrName: 'BatchExport.zip',
    slicerProfileLabel: 'Drums GM',
  },
  models: [],
});
assert.equal(batch.kind, 'batch');
assert.equal(batch.statusSeverity, 'warn');
assert.equal(batch.changes.length, 4);
assert.equal(batch.canContinue, true);
const html = renderCommonPreflightGate(batch);
assert.ok(html.includes('class="preflight-status is-warn"'));
assert.ok(html.includes('class="preflight-issues"'));
assert.ok(html.includes('Qué voy a cambiar (4)'));
console.log('  [OK] 4. Batch model and unified markup unchanged');

// 5. Los otros dos adaptadores siguen exportados con su firma.
assert.equal(typeof fromImportPreflightReport, 'function');
assert.equal(typeof fromRawSamplerPreflightReport, 'function');
assert.equal(fromImportPreflightReport.length, 4);
assert.equal(fromRawSamplerPreflightReport.length, 3);
console.log('  [OK] 5. Import/export adapter signatures preserved');

// 6. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/ui/preflightGate/index.ts', 'src/ui/preflightGate'"
  ),
  'the barrels contract must register the preflightGate barrel'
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
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.25 OLEADA 2V MODULAR CHECKS PASSED ===');
