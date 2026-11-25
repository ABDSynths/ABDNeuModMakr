// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CI typecheck gate (P2.18)
// El paso de typecheck de CI debe compilar `src` + `tests`: solo lo hace
// `test:types:all` (`tsconfig.tests.json`). `test:types` compila únicamente
// `src` y degradaría el gate sin que nada lo notara. Se lee el workflow como
// texto (sin dependencias, red ni relojes), así el contrato es determinista.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { read } from './support/sourceScan.ts';

const WORKFLOW = '.github/workflows/ci.yml';
const TYPE_TESTS_ALL = 'tsc --noEmit -p tsconfig.tests.json';

interface WorkflowStep {
  name: string;
  run: string;
}

/** Pasos del workflow: cada `- name:`/`- uses:` a 6 espacios abre un bloque. */
function parseSteps(yaml: string): WorkflowStep[] {
  const steps: WorkflowStep[] = [];
  let current: WorkflowStep | null = null;
  let scalarIndent = -1;
  for (const raw of yaml.split('\n')) {
    const line = raw.replace(/\r$/, '');
    const start = /^ {6}- (?:name|uses):\s*(.*)$/.exec(line);
    if (start) {
      if (current) steps.push(current);
      current = { name: start[1].trim(), run: '' };
      scalarIndent = -1;
      continue;
    }
    if (!current) continue;
    if (scalarIndent >= 0) {
      if (line.trim() === '') continue;
      if (line.length - line.trimStart().length >= scalarIndent) {
        current.run += `${current.run ? '\n' : ''}${line.trim()}`;
        continue;
      }
      scalarIndent = -1;
    }
    const runLine = /^ {8}run:\s*(.*)$/.exec(line);
    if (runLine) {
      const value = runLine[1].trim();
      scalarIndent = value === '|' || value === '>' ? 10 : -1;
      current.run = scalarIndent >= 0 ? '' : value;
    }
  }
  if (current) steps.push(current);
  return steps;
}

const steps = parseSteps(read(WORKFLOW));

// 1. Exactamente un paso hace typecheck: cero sería perder el gate y dos, la
//    doble compilación de `tests/` que el workflow evita a propósito.
const typecheckSteps = steps.filter((step) => /\btest:types\b/.test(step.run));
assert.equal(
  typecheckSteps.length,
  1,
  `CI must run exactly one typecheck step (found ${typecheckSteps.length}): ${typecheckSteps.map((s) => s.run).join(' | ') || 'none'}`
);
const [typecheckStep] = typecheckSteps;

// 2. Ese paso invoca el script que cubre `src` + `tests`, nunca el de solo `src`.
assert.match(typecheckStep.run, /\bnpm run test:types:all\b/, `CI typecheck must run test:types:all, got "${typecheckStep.run}"`);
assert.doesNotMatch(
  typecheckStep.run,
  /\btest:types(?!:all)\b/,
  `CI typecheck must not run test:types (src only), got "${typecheckStep.run}"`
);
assert.match(typecheckStep.name, /typecheck/i, `the typecheck step must say so in its name, got "${typecheckStep.name}"`);

// 3. Cadena script → tsconfig: `test:types:all` compila `tsconfig.tests.json`,
//    que extiende la config base e incluye `src` y `tests`.
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
assert.equal(pkg.scripts['test:types:all'], TYPE_TESTS_ALL, 'test:types:all must compile tsconfig.tests.json');
assert.equal(pkg.scripts['test:types'], 'tsc --noEmit -p tsconfig.json', 'test:types stays the src-only script');

const testsConfig = JSON.parse(read('tsconfig.tests.json')) as { extends?: string; include?: string[] };
assert.equal(testsConfig.extends, './tsconfig.json', 'tsconfig.tests.json must extend the base config');
assert.ok(
  ['src', 'tests'].every((dir) => (testsConfig.include ?? []).includes(dir)),
  `tsconfig.tests.json must include src and tests, got ${JSON.stringify(testsConfig.include)}`
);

// 4. Ningún paso re-ejecuta `npm test` ni `npm run verify`: los dos repiten el
//    typecheck dedicado (`verify` = `test:types:all` + gates + `run_all`), así
//    que un paso que los invoque vuelve a compilar `tests/` por segunda vez.
//    El lookahead deja pasar los scripts hermanos (`test:types:all`).
const REPEATED_TYPECHECK =
  /\bnpm(?:\s+(?:run|run-script))?\s+(?:test|verify)(?![\w:-])/;
const redundant = steps.filter((step) => REPEATED_TYPECHECK.test(step.run));
assert.deepEqual(
  redundant.map((step) => `${step.name}: ${step.run}`),
  [],
  `CI must not re-run npm test / npm run verify (they repeat the dedicated typecheck step): ${redundant
    .map((s) => s.run)
    .join(' | ')}`
);

console.log('=== P2.18 CI Typecheck Gate ===');
console.log(`  [OK] 1. exactly one typecheck step: "${typecheckStep.name}"`);
console.log(`  [OK] 2. runs test:types:all (src + tests), never test:types (src only)`);
console.log(`  [OK] 3. ${TYPE_TESTS_ALL} includes src + tests`);
console.log('  [OK] 4. no step re-runs npm test / npm run verify (typecheck stays single)');
console.log('=== ALL P2.18 CI TYPECHECK GATE CHECKS PASSED ===');
