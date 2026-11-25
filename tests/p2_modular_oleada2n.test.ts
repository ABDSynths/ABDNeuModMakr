import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioRecorderModal } from '../src/ui/AudioRecorderModal.ts';
import { assertBarrelCoverage, barrelExports } from './support/barrels.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL = 'src/ui/AudioRecorderModal.ts';
const BARREL = 'src/ui/recorder/renderOps.ts';
const RENDER_DIR = 'src/ui/recorder/render';
const MODAL_DIR = 'src/ui/recorder/modal';
const SHELL_MAX_LINES = 160;
const BACKLOG_CEILING = 0;

const MODULES = [
  `${RENDER_DIR}/footerActions.ts`,
  `${RENDER_DIR}/inspector.ts`,
  `${RENDER_DIR}/inspectorEvents.ts`,
  `${RENDER_DIR}/inspectorHtml.ts`,
  `${RENDER_DIR}/shell.ts`,
  `${RENDER_DIR}/shellHtml.ts`,
  `${RENDER_DIR}/takes.ts`,
  `${RENDER_DIR}/transport.ts`,
  `${MODAL_DIR}/context.ts`,
  `${MODAL_DIR}/lifecycle.ts`,
  `${MODAL_DIR}/state.ts`,
];

// 1. Todos los módulos extraídos son estrictamente < 200 líneas y están limpios.
for (const rel of MODULES) {
  const text = read(rel);
  const lines = lineCount(text);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
  assert.deepEqual(findLiteralColors(text, { names: false }), [], `${rel} must use theme tokens`);
}
for (const dir of [RENDER_DIR, MODAL_DIR]) {
  const actual = fs
    .readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `${dir}/${f}`)
    .sort();
  const expected = MODULES.filter((rel) => rel.startsWith(`${dir}/`)).sort();
  assert.deepEqual(actual, expected, `${dir} module set changed`);
}

// 2. Los originales quedan como fachada y barrel finos.
assert.ok(lineCount(read(SHELL)) < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines`);
for (const delegation of [
  "from './recorder/modal/context.ts'",
  "from './recorder/modal/lifecycle.ts'",
  "from './recorder/modal/state.ts'",
]) {
  assert.ok(read(SHELL).includes(delegation), `${SHELL} must delegate via ${delegation}`);
}
const barrelLines = lineCount(read(BARREL));
assert.ok(barrelLines < 30, `${BARREL} should stay a thin barrel (${barrelLines})`);
assert.deepEqual(
  [...barrelExports(BARREL)].sort(),
  ['render', 'renderFooterActions', 'renderTakeInspector', 'renderTakes', 'renderTransport', 'setBusy', 'syncTransportState'],
  'renderOps public surface changed'
);
for (const delegation of ['renderRecorderShell(', 'renderTransport(', 'renderTakeInspector(', 'renderInspectorHtml(', 'bindInspectorEvents(']) {
  assert.equal(
    (read(`${RENDER_DIR}/shell.ts`) + read(`${RENDER_DIR}/inspector.ts`)).includes(delegation),
    true,
    `render modules must use ${delegation}`
  );
}

// 3. API pública intacta: la fachada conserva todos sus métodos externos.
const recorder = new AudioRecorderModal();
assert.deepEqual(recorder.getTakes(), [], 'new recorder must start without takes');
assert.equal(recorder.getOperatingMode(), 'free_audio', 'default operating mode changed');
assert.equal(recorder.getAutoSamplerConfig().mode, 'auto_sweep', 'default AutoSampler mode changed');
for (const method of [
  'isOpen',
  'getTakes',
  'getSelectedTake',
  'getOperatingMode',
  'setOperatingMode',
  'getAutoSamplerConfig',
  'addExternalTake',
  'open',
  'close',
  'applyAiEnhanceToTake',
  'applyAlgorithmicDenoiseToTake',
  'applyDspDenoiseToTake',
  'applyNormalizeAndDcBlockToTake',
  'applyTrimSilenceToTake',
  'captureNoisePrintFromSelection',
  'finishTake',
  'runAutoSamplerPostProcessOnTake',
  'runAutoSamplerSweep',
  'undoTakeEdit',
]) {
  assert.equal(typeof (recorder as unknown as Record<string, unknown>)[method], 'function', `${SHELL} lost ${method}`);
}
assert.ok(read(SHELL).includes('export type { AudioRecorderContext, SessionTake, RecorderOperatingMode, LiveWaveWindowSec }'));

// 4. Barrel cubierto y registrado en el contrato global.
assertBarrelCoverage({
  barrel: BARREL,
  dir: RENDER_DIR,
  private: ['inspectorEvents', 'inspectorHtml', 'shellHtml'],
});
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/ui/recorder/renderOps.ts', 'src/ui/recorder/render', ['inspectorEvents', 'inspectorHtml', 'shellHtml'])"
  ),
  'the barrels contract must register the recorder render barrel'
);

// 5. El backlog >= 500 baja a 11 y los tres guards quedan sincronizados.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.includes('src/ui/recorder/renderOps.ts'), false, 'renderOps must leave the backlog');
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [guard, token] of [
  ['tests/p2_modular_oleada2e.test.ts', `const MAX_LEGACY_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2j.test.ts', `const MAX_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2l.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2m.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
] as const) {
  assert.ok(read(guard).includes(token), `${guard} ceiling must stay at ${BACKLOG_CEILING}`);
}

console.log('=== P2.17 Oleada 2N Modularity Suite (AudioRecorderModal + renderOps) ===');
console.log(`  [OK] 1. ${MODULES.length} recorder modules strictly < 200 lines and hygiene-clean`);
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(read(SHELL))}-line facade; renderOps a ${barrelLines}-line barrel`);
console.log('  [OK] 3. Public recorder API intact (19 methods + 4 re-exported types)');
console.log('  [OK] 4. Barrel coverage declared and registered for src/ui/recorder/render');
console.log(`  [OK] 5. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.17 OLEADA 2N MODULAR CHECKS PASSED ===');
