import assert from 'node:assert/strict';
import { assertBarrelCoverage } from './support/barrels.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { KNOB_PROCESS_ORDER } from './support/cssOrderKnobProcess.ts';
import { assertSectionOrder } from './support/cssSections.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/styles/03-knob-process.css';
const DIR = 'src/styles/knob-process';
const SHELL_MAX_LINES = 20;
const BACKLOG_CEILING = 0;

/** Parciales de la Oleada 2Q, en el orden de cascada del original. */
const PARTIALS = KNOB_PROCESS_ORDER.map((entry) => `${entry.partial}.css`);

/** Declaraciones unicas del original: si una se pierde, el split la delata. */
const ANCHORS = [
  'grid-template-columns: repeat(3, 1fr);',
  'grid-template-columns: 1fr 94px;',
  'border-left-color: var(--color-cat-9);',
  'grid-template-columns: 1fr 1fr 1.1fr;',
  'opacity: 0.45;',
];

/** Techos del backlog >= 500 que deben seguir sincronizados con este. */
const GUARDS: ReadonlyArray<readonly [string, string]> = [
  ['tests/p2_modular_oleada2e.test.ts', 'MAX_LEGACY_OVER_500'],
  ['tests/p2_modular_oleada2j.test.ts', 'MAX_OVER_500'],
  ['tests/p2_modular_oleada2l.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2m.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2n.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2o.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2p.test.ts', 'BACKLOG_CEILING'],
];

// 1. Cada parcial < 200 L con cabecera de seccion (el directorio lo cubre el barrel).
const bodies: string[] = [];
for (const name of PARTIALS) {
  const rel = `${DIR}/${name}`;
  const text = read(rel);
  bodies.push(text);
  assert.ok(text.startsWith('/* ── 03-knob-process / '), `${rel} must open with its section header`);
  assertCssPartial(rel, text);
}
// El contrato de placement fija la secuencia real de reglas de cada parcial.
const rules = assertSectionOrder(DIR, KNOB_PROCESS_ORDER);
console.log(
  `  [OK] 1. ${PARTIALS.length} knob-process partials strictly < 200 lines, header-first and brace-balanced; ${rules} rules keep their per-partial sequence`
);

// 2. Nada se ha perdido ni duplicado en la extraccion.
const all = bodies.join('\n');
for (const anchor of ANCHORS) {
  const hits = all.split(anchor).length - 1;
  assert.equal(hits, 1, `expected exactly one '${anchor}' across the partials (found ${hits})`);
}
console.log(`  [OK] 2. ${ANCHORS.length} anchor declarations preserved exactly once`);

// 3. 03-knob-process.css queda como orquestador sin reglas propias.
const shell = read(SHELL);
const shellLines = lineCount(shell);
assert.ok(shellLines < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines (${shellLines})`);
assert.equal(shell.includes('{'), false, `${SHELL} must not carry style rules`);
const imports = [...shell.matchAll(/@import\s+'\.\/knob-process\/([^']+)'/g)].map((m) => m[1]);
assert.deepEqual(imports, PARTIALS, `${SHELL} must import the partials once, in cascade order`);
console.log(`  [OK] 3. ${SHELL} is a ${shellLines}-line @import orchestrator`);

// 4. La entrada global sigue cargando el orquestador una sola vez.
const entry = read('src/style.css');
const entryImports = (entry.match(/@import\s+'\.\/styles\/03-knob-process\.css';/g) ?? []).length;
assert.equal(entryImports, 1, 'src/style.css must import the knob-process orchestrator exactly once');
assert.equal(entry.includes('./styles/knob-process/'), false, 'src/style.css must not import partials directly');
console.log('  [OK] 4. src/style.css reaches the partials only through 03-knob-process.css');

// 5. Registrado en el contrato de barrels (CSS orchestrator).
assertBarrelCoverage({ barrel: SHELL, dir: DIR, ext: '.css' });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "C('src/styles/03-knob-process.css', 'src/styles/knob-process')"
  ),
  'the barrels contract must register the knob-process orchestrator'
);
console.log('  [OK] 5. Barrel contract covers src/styles/knob-process');

// 6. Backlog >= 500: el orquestador sale de la franja y todos los techos bajan a 8.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [file, name] of GUARDS) {
  assert.ok(
    read(file).includes(`const ${name} = ${BACKLOG_CEILING};`),
    `${file} must keep ${name} at ${BACKLOG_CEILING}`
  );
}
console.log(`  [OK] 6. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING}, ${GUARDS.length} guards in sync)`);
console.log('=== ALL P2.20 OLEADA 2Q MODULAR CHECKS PASSED ===');
