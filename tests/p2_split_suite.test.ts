// Control negativo de scripts/split-suite.mjs: (1) un helper/constante que acaba
// en kit.ts porque lo usan los parciales también puede usarse en el prólogo o en
// la orquestación que se queda en el entry, así que el entry debe importarlo (el
// typecheck del propio generador es el veredicto: sin el import, TS2304); (2) en
// modo harness, una cabecera `console.log` entre dos `test(...)` viaja con la
// llamada siguiente y se conserva con su recuento y su orden, y un helper del
// kit usado en el resumen final se importa en el entry; (3) un único
// runner `main()` con el harness local dentro se parte por llamadas, con el
// harness en el kit y el prólogo/epílogo en el entry.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './support/sourceScan.ts';

const WORK = 'tests/.selfcheck/split-suite';
const FIXTURES = 'scripts/fixtures/split-suite';

interface SplitTree {
  entry: string;
  kit: string;
  parts: string[];
  all: string;
}

/** Copia el fixture, lo parte con `--write` y devuelve lo generado; limpia siempre. */
function runSplit(fixture: string): SplitTree {
  const dir = path.join(ROOT, WORK);
  const source = `${WORK}/${fixture}.ts`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, FIXTURES, `${fixture}.ts`), path.join(ROOT, source));
  try {
    execFileSync(
      process.execPath,
      [
        path.join(ROOT, 'scripts/split-suite.mjs'),
        source,
        '--write',
        '--out',
        `${WORK}/out`,
        '--name',
        `splitFixture${fixture}`,
        '--per-part',
        '1',
      ],
      { cwd: ROOT, stdio: 'inherit' }
    );
    const read = (rel: string): string =>
      fs.existsSync(path.join(ROOT, rel)) ? fs.readFileSync(path.join(ROOT, rel), 'utf8') : '';
    const outDir = `${WORK}/out`;
    const parts = fs
      .readdirSync(path.join(ROOT, outDir))
      .filter((file) => /^part\d+\.ts$/.test(file))
      .sort()
      .map((file) => read(`${outDir}/${file}`));
    const entry = read(source);
    const kit = read(`${outDir}/kit.ts`);
    return { entry, kit, parts, all: [entry, kit, ...parts].join('\n') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function splitFixture(fixture: string, expected: readonly string[]): void {
  const { entry } = runSplit(fixture);
  assert.match(entry, /from '\.\/out\/kit\.ts';/, `${fixture}: el entry debe importar el kit`);
  for (const name of expected) {
    assert.match(
      entry,
      new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from '\\./out/kit\\.ts';`),
      `${fixture}: el entry usa ${name} (del kit) y debe importarlo`
    );
  }
}

splitFixture('prologue', ['OFFSET', 'shifted']);
splitFixture('orchestration', ['shifted']);
console.log('=== P2.16 Split-Suite Entry Imports ===');
console.log('  [OK] entry imports kit helpers used by prologue (sections) and orchestration (functions)');

// Harness: `console.log('BETWEEN_MARKER')` entre dos `await test(...)`.
const harness = runSplit('harnessBetween');
const fixtureText = fs.readFileSync(path.join(ROOT, FIXTURES, 'harnessBetween.ts'), 'utf8');
const logCount = (text: string): number => (text.match(/console\.log\s*\(/g) ?? []).length;
assert.equal(
  logCount(harness.all),
  logCount(fixtureText),
  'harness: el recuento de console.log generado debe ser el del fixture'
);
const marked = harness.parts.filter((part) => part.includes('BETWEEN_MARKER'));
assert.equal(marked.length, 1, 'harness: la cabecera entre test() aparece exactamente una vez');
assert.ok(
  marked[0].indexOf('BETWEEN_MARKER') < marked[0].indexOf("'beta'"),
  'harness: la cabecera viaja con la llamada siguiente, en su orden'
);
assert.ok(!harness.parts[0].includes('BETWEEN_MARKER'), 'harness: el primer parcial no debe absorberla');
assert.match(harness.entry, /harness summary/, 'harness: el resumen final se queda en el entry');
assert.match(harness.kit, /export function summaryLine/, 'harness: el helper compartido va al kit');
assert.match(
  harness.entry,
  /import \{[^}]*\bsummaryLine\b[^}]*\} from '\.\/out\/kit\.ts';/,
  'harness: el entry importa del kit el helper que usa en el resumen final'
);
assert.doesNotMatch(harness.entry, /function summaryLine/, 'harness: el helper no se duplica en el entry');
console.log('  [OK] harness header between test() keeps its count and order through --write');
console.log('  [OK] harness entry imports the kit helper used by the final summary');

// Runner único (`main`) con el harness local dentro del cuerpo.
const runner = runSplit('runnerHarness');
assert.match(runner.entry, /async function main\(\): Promise<void> \{/, 'runner: el entry reconstruye el runner');
assert.match(runner.entry, /for \(const part of PARTS\) await part\(\);/, 'runner: el entry orquesta los parciales');
assert.match(runner.entry, /main\(\)\.catch\(/, 'runner: el entry conserva la invocación final');
assert.doesNotMatch(runner.entry, /await test\(/, 'runner: las llamadas no se quedan en el entry');
assert.match(runner.kit, /async function test\(/, 'runner: el harness local va al kit');
assert.match(runner.entry, /fixture summary/, 'runner: el resumen final se queda en el entry');
// alpha · beta · (gamma+delta): el `const pair` del cuerpo fija el grupo.
assert.equal(runner.parts.length, 3, 'runner: un parcial por llamada, salvo los tests que comparten un const');
const sharedPart = runner.parts.filter((part) => part.includes('const pair'));
assert.equal(sharedPart.length, 1, 'runner: el const compartido aparece una vez');
assert.ok(
  sharedPart[0].includes("'gamma'") && sharedPart[0].includes("'delta'"),
  'runner: los tests que usan el const compartido caen en el mismo parcial'
);
const markedRunner = runner.parts.filter((part) => part.includes('BETWEEN_MARKER'));
assert.equal(markedRunner.length, 1, 'runner: la cabecera entre test() aparece una vez');
assert.ok(
  markedRunner[0].indexOf('BETWEEN_MARKER') < markedRunner[0].indexOf("'beta'"),
  'runner: la cabecera va antes de su test'
);
assert.equal(
  logCount(runner.all),
  logCount(fs.readFileSync(path.join(ROOT, FIXTURES, 'runnerHarness.ts'), 'utf8')),
  'runner: el recuento de console.log se conserva'
);
console.log('  [OK] single main() with local test() splits per call (harness in kit, summary in entry)');

// Un único `test(nombre, async (t) => …)` con subtests `t.test(...)`.
const subs = runSplit('subtests');
assert.match(subs.entry, /test\('subtests fixture', async \(t\) => \{/, 'subtests: el entry reconstruye el test padre');
assert.match(subs.entry, /await runPart01\(t\);/, 'subtests: el entry pasa el contexto a los parciales');
assert.doesNotMatch(subs.entry, /t\.test\(/, 'subtests: los subtests salen del entry');
assert.match(
  subs.parts[0],
  /import type \{ TestContext \} from 'node:test';/,
  'subtests: el parcial importa el tipo del contexto'
);
assert.match(subs.parts[0], /export async function runPart01\(t: TestContext\)/, 'subtests: el parcial recibe el contexto');
assert.equal(subs.parts.length, 2, 'subtests: un parcial por subtest con --per-part 1');
const markedSubs = subs.parts.filter((part) => part.includes('BETWEEN_MARKER'));
assert.equal(markedSubs.length, 1, 'subtests: la cabecera entre subtests aparece una vez');
assert.ok(
  markedSubs[0].indexOf('BETWEEN_MARKER') < markedSubs[0].indexOf("'beta'"),
  'subtests: la cabecera va antes de su subtest'
);
assert.equal(
  logCount(subs.all),
  logCount(fs.readFileSync(path.join(ROOT, FIXTURES, 'subtests.ts'), 'utf8')),
  'subtests: el recuento de console.log se conserva'
);
console.log('  [OK] single test() with t.test subtests splits per subtest (context typed in parts)');

// `--plan` no puede dar por bueno un reparto que `--write` rechazaría.
fs.mkdirSync(path.join(ROOT, WORK), { recursive: true });
const overflow = `${WORK}/overflow.ts`;
fs.copyFileSync(path.join(ROOT, FIXTURES, 'runnerHarness.ts'), path.join(ROOT, overflow));
const planned = spawnSync(
  process.execPath,
  [path.join(ROOT, 'scripts/split-suite.mjs'), overflow, '--plan', '--max-lines', '8'],
  { cwd: ROOT, encoding: 'utf8' }
);
fs.rmSync(path.join(ROOT, WORK), { recursive: true, force: true });
assert.notEqual(planned.status, 0, 'plan: un fichero por encima del techo debe salir con error');
assert.match(planned.stdout, /\[FAIL\] .*\(> 8\)/, 'plan: debe nombrar el fichero y el techo');
assert.doesNotMatch(planned.stdout, /\[OK\] plan:/, 'plan: no puede dar el reparto por bueno');
console.log('  [OK] --plan fails when any generated file exceeds the line ceiling');
console.log('=== ALL P2.16 SPLIT-SUITE ENTRY IMPORT CHECKS PASSED ===');
