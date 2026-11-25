import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertBarrelCoverage } from './support/barrels.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL = 'src/styles/18-modal-recorder.css';
const DIR = 'src/styles/modal-recorder';
const SHELL_MAX_LINES = 20;
const BACKLOG_CEILING = 0;

/** Parciales de la Oleada 2O, en el orden de cascada del original. */
const PARTIALS = [
  '01-rec-dot-device.css',
  '02-lcd-meters-transport.css',
  '03-inspector-wave.css',
  '04-takes-list.css',
  '05-autosampler-matrix.css',
  '06-autosampler-cells.css',
  '07-manual-velocity-slots.css',
  '08-velocity-curve-viz.css',
];

/** Declaraciones unicas del original: si una se pierde, el split la delata. */
const ANCHORS = [
  'animation: nmm-recorder-blink 1s steps(2, start) infinite;',
  'grid-template-columns: auto 1fr auto;',
  'background: var(--color-vu-gradient);',
  'position: sticky;',
  'grid-column: span 3;',
  'border-radius: var(--radius-sm) var(--radius-sm) 0 0;',
];

// 1. El directorio contiene exactamente los parciales esperados, cada uno < 200 L.
const files = fs
  .readdirSync(path.join(ROOT, DIR))
  .filter((name) => name.endsWith('.css'))
  .sort();
assert.deepEqual(files, PARTIALS, `${DIR} must hold exactly the 2O partials`);

const bodies: string[] = [];
for (const name of PARTIALS) {
  const rel = `${DIR}/${name}`;
  const text = read(rel);
  bodies.push(text);
  assert.ok(text.startsWith('/* ── 18-modal-recorder / '), `${rel} must open with its section header`);
  assertCssPartial(rel, text);
}
console.log(`  [OK] 1. ${PARTIALS.length} recorder partials strictly < 200 lines, header-first and brace-balanced`);

// 2. Nada se ha perdido ni duplicado en la extraccion.
const all = bodies.join('\n');
for (const anchor of ANCHORS) {
  const hits = all.split(anchor).length - 1;
  assert.equal(hits, 1, `expected exactly one '${anchor}' across the partials (found ${hits})`);
}
console.log(`  [OK] 2. ${ANCHORS.length} anchor declarations preserved exactly once`);

// 3. 18-modal-recorder.css queda como orquestador sin reglas propias.
const shell = read(SHELL);
const shellLines = lineCount(shell);
assert.ok(shellLines < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines (${shellLines})`);
assert.equal(shell.includes('{'), false, `${SHELL} must not carry style rules`);
const imports = [...shell.matchAll(/@import\s+'\.\/modal-recorder\/([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(imports, PARTIALS, `${SHELL} must import the partials once, in cascade order`);
console.log(`  [OK] 3. ${SHELL} is a ${shellLines}-line @import orchestrator`);

// 4. La entrada global sigue cargando el orquestador una sola vez.
const entry = read('src/style.css');
const entryImports = (entry.match(/@import\s+'\.\/styles\/18-modal-recorder\.css';/g) ?? []).length;
assert.equal(entryImports, 1, 'src/style.css must import the recorder orchestrator exactly once');
assert.equal(entry.includes('./styles/modal-recorder/'), false, 'src/style.css must not import partials directly');
console.log('  [OK] 4. src/style.css reaches the partials only through 18-modal-recorder.css');

// 5. Registrado en el contrato de barrels (CSS orchestrator) y en su allowlist.
assertBarrelCoverage({ barrel: SHELL, dir: DIR, ext: '.css' });
const contract = read('tests/p2_barrels_contract.test.ts');
assert.ok(
  contract.includes("C('src/styles/18-modal-recorder.css', 'src/styles/modal-recorder')"),
  'the barrels contract must register the recorder orchestrator'
);
assert.ok(
  contract.includes("'src/styles/18-modal-recorder.css',\n    'src/styles/19-modal-canonical.css'"),
  'the CSS orchestrator allowlist must include 18-modal-recorder.css'
);
console.log('  [OK] 5. Barrel contract covers src/styles/modal-recorder');

// 6. Backlog >= 500: el orquestador sale de la franja y el techo baja a 10.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [guard, token] of [
  ['tests/p2_modular_oleada2e.test.ts', `const MAX_LEGACY_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2j.test.ts', `const MAX_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2l.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2m.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2n.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
] as const) {
  assert.ok(read(guard).includes(token), `${guard} ceiling must stay at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.18 OLEADA 2O MODULAR CHECKS PASSED ===');
