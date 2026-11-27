// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Tests Size Guard (P2.15)
// Ninguna suite `tests/**/*.test.ts` puede alcanzar 200 líneas. `tests/suites/**`
// queda fuera del barrido: son módulos internos de una suite ya partida, no
// entradas ejecutables, y los vigilan las suites que los importan (más el
// presupuesto total de `tests/`).
// Las heredadas viven en una allowlist con techo EXACTO y agrupadas por OLEADA
// OBJETIVO: el backlog solo encoge (partir borra la fila y baja el presupuesto
// de filas; encoger baja el techo) y nada nuevo se apadrina. Son 28 filas: las
// 31 previas contaban `phase11_expanded_model`, `phase32_formats_block1` y el
// entry de `phase6Units`, ya partidos. El árbol hereda el ratchet 500/1000 de `src/`: cero ficheros
// >= 1000, backlog >= 500 congelado por nombre y total de líneas exacto.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SELF = 'tests/p2_tests_size_guard.test.ts';
const LIMIT = 200;
/** Módulos internos de suites partidas: fuera del techo de las entradas. */
const SUITE_INTERNALS = 'tests/suites/';
/** Oleadas objetivo de partida, en el orden en que se abordan. */
const TARGET_WAVES = ['3A', '3B', '3C', '3D', '3E'] as const;
type TargetWave = (typeof TARGET_WAVES)[number];

/**
 * Ruta (POSIX), líneas actuales (techo intocable) y oleada objetivo. Se mide
 * con el `lineCount` compartido (líneas reales, sin la línea fantasma final):
 * por eso cada techo es el recuento físico.
 */
const ALLOWANCE: ReadonlyArray<readonly [string, number, TargetWave]> = [
  // 3A formatos · 3B pipeline · 3C import/export · 3D IA · 3E modelo/UI.
  ['tests/phase32_formats_block2b.test.ts', 354, '3A'],
  ['tests/phase32_formats_block3.test.ts', 340, '3A'],
  ['tests/phase2_formats.test.ts', 335, '3A'],
  ['tests/phase32_formats_block4.test.ts', 330, '3A'],
  ['tests/phase32_formats_vintage_disks.test.ts', 222, '3A'],
  ['tests/phase32_formats_block2a.test.ts', 273, '3A'],
  ['tests/phase28_decent_kontakt.test.ts', 234, '3A'],
  ['tests/audioSlicer.test.ts', 425, '3B'],
  ['tests/phase1_pipeline.test.ts', 342, '3B'],
  ['tests/phase22_advanced_sampler.test.ts', 319, '3B'],
  ['tests/phase16_raw_export.test.ts', 328, '3C'],
  ['tests/phase35_neuron_bank_import.test.ts', 317, '3C'],
  ['tests/phase18_universal_import.test.ts', 246, '3C'],
  ['tests/phase27_byok_text.test.ts', 272, '3D'],
  ['tests/phase35_ai_honesty.test.ts', 249, '3D'],
  ['tests/phase46_ai_honesty_and_audio.test.ts', 234, '3D'],
  ['tests/phase35_musician_wizard.test.ts', 369, '3E'],
  ['tests/phase23_sublibraries.test.ts', 334, '3E'],
  ['tests/phase0_canonical_contract.test.ts', 256, '3E'],
  ['tests/phase5_ux.test.ts', 235, '3E'],
  ['tests/zoneTemplates.test.ts', 220, '3E'],
];

/**
 * Ratchet del árbol `tests/` completo (módulos `.ts`): el backlog >= 500 está
 * congelado por nombre y el total de líneas solo puede encoger. Partir un
 * fichero baja el total; añadir líneas sueltas obliga a partir algo o a subir
 * este presupuesto a mano, que es exactamente el aviso que se busca.
 */
const TESTS_LINE_BUDGET = 32140;
/** Filas heredadas, congeladas: añadir una falla; al partirlas, baja el número. */
const LEGACY_ROW_BUDGET = 21;
const LEGACY_TESTS_500: readonly string[] = [];

const discovered = walk('tests', ['.test.ts']);
const suites = discovered.filter((rel) => !rel.startsWith(SUITE_INTERNALS));
const sizes = new Map(suites.map((rel) => [rel, lineCount(read(rel))] as const));
/** Tamaño de una suite, o `null` si la ruta ya no es una suite descubierta. */
const sizeOf = (rel: string): number | null => sizes.get(rel) ?? null;

const rows = ALLOWANCE.map(([rel, ceiling, wave]) => ({ rel, ceiling, wave, size: sizeOf(rel) }));
const stale = rows.filter((row) => row.size === null).map((row) => row.rel);
const shrunk = rows.filter((row) => row.size !== null && row.size < LIMIT).map((row) => row.rel);
const allowed = new Set(ALLOWANCE.map(([rel]) => rel));
const oversized = [...sizes].filter(([, n]) => n >= LIMIT).map(([rel]) => rel);
const unexpected = oversized.filter((rel) => !allowed.has(rel));
/** Cualquier desvio, en mas o en menos: un techo solo puede bajar, nunca flotar. */
const drifted = rows
  .filter((row) => row.size !== null && row.size !== row.ceiling)
  .map((row) => `${row.rel} (${row.size} vs ceiling ${row.ceiling})`);
/** Bloques contiguos de oleada tal como aparecen: debe ser exactamente el plan. */
const waveBlocks = rows.map((row) => row.wave).filter((w, i, all) => i === 0 || w !== all[i - 1]);
const wavePlan = TARGET_WAVES.map((w) => `${w}x${rows.filter((r) => r.wave === w).length}`).join(' ');

// 1. La propia suite se descubre y cumple: si el escaneo se rompiera, todo
//    lo demás pasaría en vacío.
const selfSize = sizeOf(SELF);
assert.ok(selfSize !== null, `${SELF} must be discovered as a suite`);
// La exclusión es un contrato, no un agujero: una entrada `*.test.ts` dentro de
// `tests/suites/` la ejecutaría `run_all` y escaparía a este techo.
assert.deepEqual(
  discovered.filter((rel) => rel.startsWith(SUITE_INTERNALS)),
  [],
  `${SUITE_INTERNALS} holds suite internals, not runnable entries: move a \`*.test.ts\` entry out of ${SUITE_INTERNALS} or it runs unmeasured`
);
assert.ok(selfSize < LIMIT, `${SELF} must stay below ${LIMIT} lines (has ${selfSize})`);

// 2. Allowlist sana: sin filas duplicadas, fantasma ni de suites ya partidas.
const duplicatedRows = ALLOWANCE.map(([rel]) => rel).filter((rel, i, all) => all.indexOf(rel) !== i);
assert.deepEqual(duplicatedRows, [], `duplicate allowance rows: ${duplicatedRows.join(', ')}`);
assert.equal(
  ALLOWANCE.length,
  LEGACY_ROW_BUDGET,
  ALLOWANCE.length > LEGACY_ROW_BUDGET
    ? `allowance grew to ${ALLOWANCE.length} rows (budget ${LEGACY_ROW_BUDGET}): a new suite must split below ${LIMIT}, never be grandfathered`
    : `allowance shrank to ${ALLOWANCE.length} rows: lower LEGACY_ROW_BUDGET to ${ALLOWANCE.length} so the backlog only goes down`
);
assert.deepEqual(
  stale,
  [],
  `allowance rows whose suite no longer exists: ${stale.join(', ')} — delete those rows`
);
assert.deepEqual(
  shrunk,
  [],
  `allowance rows for suites already below ${LIMIT} lines: ${shrunk.join(', ')} — delete those rows (the allowance only shrinks)`
);
// La allowlist es además un plan: cada fila declara su oleada y las oleadas
// forman bloques en el orden del plan, así que añadir, borrar o reordenar
// filas sin actualizar la oleada falla aquí.
assert.deepEqual(
  waveBlocks,
  [...TARGET_WAVES],
  `allowance must be grouped by target oleada in the order ${TARGET_WAVES.join(' < ')} (got ${waveBlocks.join(', ')}) — every row names one target and the backlog empties wave by wave`
);

// 3. Ninguna suite nueva alcanza el umbral.
assert.deepEqual(
  unexpected,
  [],
  `suite(s) at or above ${LIMIT} lines without an allowance row: ${unexpected
    .map((rel) => `${sizeOf(rel)} ${rel}`)
    .join(', ')} — split below ${LIMIT}; the allowance only shrinks, new suites are never grandfathered`
);

// 4. Techo exacto, no solo máximo: crecer falla y encoger obliga a bajar el
//    número. Un techo holgado dejaría volver al tamaño antiguo sin aviso.
assert.deepEqual(
  drifted,
  [],
  `legacy suite size drifted from its ceiling: ${drifted.join(', ')} — a grown suite must split instead of raising the ceiling; a shrunk one must lower it to its new size`
);

console.log('=== P2.15 Tests Size Guard (suites legacy) ===');
console.log(
  `  [OK] 1. ${suites.length} suites scanned (${SUITE_INTERNALS}** excluded); ${SELF} is discovered and < ${LIMIT} lines`
);
console.log(
  `  [OK] 2. Allowance has ${ALLOWANCE.length}/${LEGACY_ROW_BUDGET} live rows, no duplicates, no shrunk leftovers, wave plan ${wavePlan}`
);
console.log(`  [OK] 3. Zero suites at or above ${LIMIT} lines outside the allowance`);
console.log(`  [OK] 4. ${ALLOWANCE.length} legacy ceilings match their suites exactly (growth and drift fail)`);

// 5. Ratchet 500/1000 sobre todo `tests/` (`.selfcheck` son fixtures ajenas).
const testSources = walk('tests').filter((rel) => !rel.includes('/.selfcheck/'));
const treeSizes = new Map(testSources.map((rel) => [rel, lineCount(read(rel))] as const));
const testLines = [...treeSizes.values()].reduce((total, n) => total + n, 0);
const testMonoliths = [...treeSizes].filter(([, n]) => n >= 1000).map(([rel]) => rel);
const testBacklog500 = [...treeSizes].filter(([, n]) => n >= 500).map(([rel]) => rel).sort();
const joined500 = testBacklog500.filter((rel) => !LEGACY_TESTS_500.includes(rel));
const left500 = LEGACY_TESTS_500.filter((rel) => !testBacklog500.includes(rel));
const delta = testLines - TESTS_LINE_BUDGET;

assert.deepEqual(testMonoliths, [], `tests/ files at or above 1000 lines must be split: ${testMonoliths.join(', ')}`);
assert.deepEqual(
  testBacklog500,
  LEGACY_TESTS_500,
  joined500.length > 0
    ? `new tests/ file(s) at or above 500 lines: ${joined500.join(', ')} — split them; the >= 500 backlog only shrinks`
    : `tests/ file(s) no longer at or above 500 lines: ${left500.join(', ')} — remove them from LEGACY_TESTS_500`
);
assert.equal(
  testLines,
  TESTS_LINE_BUDGET,
  delta > 0
    ? `tests/ grew ${delta} line(s) to ${testLines} (budget ${TESTS_LINE_BUDGET}): split a suite instead of raising the budget`
    : `tests/ shrank ${-delta} line(s) to ${testLines}: lower TESTS_LINE_BUDGET to ${testLines} so the saved total only goes down`
);
console.log(
  `  [OK] 5. tests/ ratchet: ${testLines}/${TESTS_LINE_BUDGET} lines (exact), ${testBacklog500.length} files >= 500, 0 >= 1000`
);
console.log('=== ALL P2.15 TESTS SIZE GUARD CHECKS PASSED ===');
