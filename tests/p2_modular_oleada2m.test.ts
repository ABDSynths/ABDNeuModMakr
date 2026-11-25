import assert from 'node:assert/strict';
import { assertBarrelCoverage } from './support/barrels.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/styles/05-drawers.css';
const DIR = 'src/styles/drawers';
const SHELL_MAX_LINES = 20;
const BACKLOG_CEILING = 0;

/** Partials de la Oleada 2M, en el orden de cascada del original. */
const PARTIALS = [
  '01-modal-shell.css',
  '02-drawer-panels.css',
  '03-drawer-tabs.css',
  '04-switch-controls.css',
  '05-acoustic-intel.css',
  '06-telemetry-audit.css',
  '07-bank-lists.css',
];

/** Declaraciones unicas del original: si una se pierde, el split la delata. */
const ANCHORS = [
  'transform: translateX(100%);',
  'container-name: zone-drawer;',
  'grid-template-columns: repeat(auto-fit, minmax(115px, 1fr));',
  '--switch-w: 40px;',
  'repeating-linear-gradient(',
];

// 1. Cada parcial < 200 L con cabecera de seccion (el directorio lo cubre el barrel).
const bodies: string[] = [];
for (const name of PARTIALS) {
  const rel = `${DIR}/${name}`;
  const text = read(rel);
  bodies.push(text);
  assert.ok(text.startsWith('/* ── 05-drawers / '), `${rel} must open with its section header`);
  assertCssPartial(rel, text);
}
console.log(`  [OK] 1. ${PARTIALS.length} drawer partials strictly < 200 lines, header-first and brace-balanced`);

// 2. Nada se ha perdido ni duplicado en la extraccion.
const all = bodies.join('\n');
for (const anchor of ANCHORS) {
  const hits = all.split(anchor).length - 1;
  assert.equal(hits, 1, `expected exactly one '${anchor}' across the partials (found ${hits})`);
}
console.log(`  [OK] 2. ${ANCHORS.length} anchor declarations preserved exactly once`);

// 3. 05-drawers.css queda como orquestador sin reglas propias.
const shell = read(SHELL);
const shellLines = lineCount(shell);
assert.ok(shellLines < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines (${shellLines})`);
assert.equal(shell.includes('{'), false, `${SHELL} must not carry style rules`);
const imports = [...shell.matchAll(/@import\s+'\.\/drawers\/([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(imports, PARTIALS, `${SHELL} must import the partials once, in cascade order`);
console.log(`  [OK] 3. ${SHELL} is a ${shellLines}-line @import orchestrator`);

// 4. La entrada global sigue cargando el orquestador una sola vez.
const entry = read('src/style.css');
const entryImports = (entry.match(/@import\s+'\.\/styles\/05-drawers\.css';/g) ?? []).length;
assert.equal(entryImports, 1, 'src/style.css must import the drawers orchestrator exactly once');
assert.equal(entry.includes('./styles/drawers/'), false, 'src/style.css must not import partials directly');
console.log('  [OK] 4. src/style.css reaches the partials only through 05-drawers.css');

// 5. Registrado en el contrato de barrels (CSS orchestrator).
assertBarrelCoverage({ barrel: SHELL, dir: DIR, ext: '.css' });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes("C('src/styles/05-drawers.css', 'src/styles/drawers')"),
  'the barrels contract must register the drawers orchestrator'
);
console.log('  [OK] 5. Barrel contract covers src/styles/drawers');

// 6. Backlog >= 500: el orquestador sale de la franja y el techo baja a 10 (2O).
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.ok(
  over500.length <= BACKLOG_CEILING,
  `>= 500 line backlog is ${over500.length}, above the ${BACKLOG_CEILING} ceiling`
);
assert.ok(
  read('tests/p2_modular_oleada2e.test.ts').includes(`const MAX_LEGACY_OVER_500 = ${BACKLOG_CEILING};`),
  'the 2E guard ceiling must stay in sync with this oleada'
);
console.log(`  [OK] 6. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.13 OLEADA 2M MODULAR CHECKS PASSED ===');
