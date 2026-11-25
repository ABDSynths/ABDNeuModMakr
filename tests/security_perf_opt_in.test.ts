// Presupuesto temporal de las compuertas de seguridad.
// La batería completa la ejecuta de verdad: `tests/support/suiteRunner.ts` le
// pasa ABD_SECURITY_PERF=1. A mano se salta salvo que la variable esté a 1, y
// ABD_SECURITY_PERF=0 también la desactiva dentro de `verify`.
//
// El veredicto es RELATIVO: cada caso se compara con una pasada completa del
// mismo buffer medida en este run (el trabajo exhaustivo que la compuerta
// evita), no con milisegundos absolutos. El viejo tope fijo de 3 s dependía
// del portátil y no veía el pre-fix de `.nki` (2,2 s). Ver `perfBudget.ts`.
import assert from 'node:assert/strict';
import { FULL_PASSES_ALLOWED, bestSyncMs, gateBudgetMs, gateMs } from './support/perfBudget.ts';
import { read, stripComments, walk } from './support/sourceScan.ts';

// ── Contrato estático: las compuertas se afirman por razon, nunca por reloj.
// Cualquier medida (`Date.now() - …`, `performance.now() - …`) o
// `process.hrtime` reintroduce un umbral que depende de la maquina y de las
// demas suites en vuelo; por eso los presupuestos temporales solo existen aqui
// y en `support/perfBudget.ts`, y este guard corre tambien sin la variable.
const CLOCK_RE = /\b(?:Date\.now|performance\.now)\s*\(\s*\)\s*-|process\.hrtime/;
const gateFiles = [...walk('tests/suites/securityHardening'), 'tests/security_hardening.test.ts'];
const clocked = gateFiles.filter((rel) => CLOCK_RE.test(stripComments(read(rel))));
assert.deepEqual(
  clocked,
  [],
  `security gates must assert the rejection reason, never a clock: ${clocked.join(', ')} — move any timing to this opt-in suite`
);
assert.deepEqual(
  walk('tests').filter((rel) => /support\/perfBudget\.ts/.test(read(rel))),
  ['tests/security_perf_opt_in.test.ts'],
  'timing budgets must live only in the opt-in suite'
);
console.log('=== Security gate timing contract: reason-based, no clocks in the hardening suite ===');

if (process.env.ABD_SECURITY_PERF !== '1') {
  console.log('=== Security gate timing (opt-in) skipped: set ABD_SECURITY_PERF=1 ===');
} else {
  const { buildDsSamples, buildNkiZones, buildPresetBomb, buildSfzQuadro } = await import(
    './suites/securityHardening/kit.ts'
  );
  const { importSfzToNativeCapped } = await import('../src/formats/SfzParser.ts');
  const { parseUniversalSamplerCapped } = await import('../src/core/import/rawSamplerParsers.ts');

  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;
  const enc = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
  // Fixtures construidos UNA vez, fuera de la medida: se mide la compuerta.
  const sfzBomb = buildSfzQuadro(20000, 2048);
  const dsBigBytes = buildDsSamples(150000);
  const nkiManyBytes = buildNkiZones(20000);
  const dsBig = new TextDecoder('utf-8').decode(dsBigBytes);
  const nkiMany = new TextDecoder('utf-8').decode(nkiManyBytes);
  const dsBombText = buildPresetBomb(
    (i) => `<sample path="s${i}.wav" rootNote="60">`,
    '<DecentSampler><groups><group>',
    '</group></groups></DecentSampler>',
    190000
  );
  const nkiBombText = buildPresetBomb(
    (i) => `<zone sample="s${i}.wav" rootKey="60">`,
    '<kontakt-instrument name="r">',
    '</kontakt-instrument>',
    190000
  );
  const dsBomb = enc(dsBombText);
  const nkiBomb = enc(nkiBombText);

  /** Pasada completa: cuenta TODAS las coincidencias, sin la salida temprana de la compuerta. */
  const scanAll = (text: string, needle: string): void => {
    let n = 0;
    for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) n++;
    if (n === 0) throw new Error(`calibración sin coincidencias para "${needle}"`);
  };
  const scanSfzOpcodes = (text: string): void => {
    const re = /(?:^|\s)[a-zA-Z0-9_]+\s*=/g;
    let n = 0;
    while (re.exec(text) !== null) n++;
    if (n === 0) throw new Error('calibración SFZ sin opcodes');
  };

  const measure = async (label: string, gate: () => unknown, fullPass: () => void): Promise<void> => {
    const fullPassMs = bestSyncMs(fullPass);
    const budgetMs = gateBudgetMs(fullPassMs);
    const elapsed = await gateMs(gate, budgetMs);
    const passes = elapsed / fullPassMs;
    assert.ok(
      elapsed <= budgetMs,
      `${label}: ${elapsed.toFixed(1)}ms = ${passes.toFixed(1)} pasadas > ${budgetMs.toFixed(0)}ms (presupuesto ${FULL_PASSES_ALLOWED})`
    );
    console.log(
      `  [OK] ${label}: ${elapsed.toFixed(1)}ms = ${passes.toFixed(2)} pasadas (pasada ${fullPassMs.toFixed(1)}ms, presupuesto ${budgetMs.toFixed(0)}ms)`
    );
  };

  const CASES: ReadonlyArray<readonly [string, () => unknown, () => void]> = [
    ['20a SFZ quadratic bomb', () => importSfzToNativeCapped(sfzBomb, 'evil.sfz', []), () => scanSfzOpcodes(sfzBomb)],
    ['21a dspreset 9 MB definition', () => parseUniversalSamplerCapped('evil.dspreset', ab(dsBigBytes), new Map()), () => scanAll(dsBig.toLowerCase(), '<sample')],
    ['22a dspreset 190k tags', () => parseUniversalSamplerCapped('r.dspreset', dsBomb, new Map()), () => scanAll(dsBombText.toLowerCase(), '<sample')],
    ['22b nki 190k zones', () => parseUniversalSamplerCapped('r.nki', nkiBomb, new Map()), () => scanAll(nkiBombText.toLowerCase(), '<zone')],
    ['21b nki 20k zones', () => parseUniversalSamplerCapped('evil.nki', ab(nkiManyBytes), new Map()), () => scanAll(nkiMany.toLowerCase(), '<zone')],
  ];

  console.log('=== Security gate timing (opt-in, relative to a full pass) ===');
  for (const [label, gate, fullPass] of CASES) await measure(label, gate, fullPass);
  console.log('=== SECURITY GATE TIMING (OPT-IN) PASSED ===');
}
