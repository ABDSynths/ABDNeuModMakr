import assert from 'node:assert/strict';
import { assertBarrelCoverage } from './support/barrels.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { MODAL_CANONICAL_ORDER } from './support/modalCanonicalOrder.ts';
import { lineCount, read } from './support/sourceScan.ts';

const DIR = 'src/styles/modal-canonical';
const BARREL = 'src/styles/19-modal-canonical.css';

const PARTIALS = [
  '01-shell-sizes',
  '02-dropzones-rows',
  '03-raw-export',
  '04-preflight-issues',
  '05-status-pills-metrics',
];

/** Selectores individuales del CSS canonico: las 92 reglas se expanden a 108. */
const SELECTOR_COUNT = 108;

/**
 * Selectores de regla del CSS, en orden de cascada. Aplana at-rules y respeta
 * comentarios, de modo que la comparacion sea posicional y no solo de conjunto.
 */
function ruleSelectors(css: string): string[] {
  const out: string[] = [];
  let buf = '';
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 1;
      continue;
    }
    if (ch === '{') {
      const prelude = buf.replace(/\s+/g, ' ').trim();
      if (prelude.length > 0 && !prelude.startsWith('@')) out.push(prelude);
      buf = '';
      continue;
    }
    if (ch === '}' || ch === ';') {
      buf = '';
      continue;
    }
    buf += ch;
  }
  return out;
}

// 1. Orquestador delgado con los cinco parciales en orden de cascada. Tambien pasa por
//    el guard compartido (llaves y colores), no solo por el recuento de lineas.
const barrelCss = read(BARREL);
assert.ok(lineCount(barrelCss) < 20, `${BARREL} should stay below 20 lines`);
assertCssPartial(BARREL, barrelCss, { allowImports: true });
const imports = [...barrelCss.matchAll(/@import '\.\/modal-canonical\/([A-Za-z0-9_-]+)\.css';/g)].map(
  (m) => m[1]
);
assert.deepEqual(imports, PARTIALS, `${BARREL} must import every partial once in cascade order`);


// 2. Cada parcial: < 200 lineas, llaves equilibradas, sin colores crudos ni @import.
let totalLines = 0;
for (const partial of PARTIALS) {
  totalLines += assertCssPartial(`${DIR}/${partial}.css`);
}

// 3. Contrato de orden: una entrada por parcial, en el mismo orden de cascada.
assert.deepEqual(
  MODAL_CANONICAL_ORDER.map((entry) => entry.partial),
  PARTIALS,
  'modalCanonicalOrder must describe the five partials in cascade order'
);

// 4. Secuencia exacta: la concatenacion de los parciales replica, regla a regla,
//    el orden del build anterior (bloque contiguo del bundle, 0 diferencias).
const concatenated: string[] = [];
for (const [index, partial] of PARTIALS.entries()) {
  const actual = ruleSelectors(read(`${DIR}/${partial}.css`));
  assert.deepEqual(
    actual,
    [...MODAL_CANONICAL_ORDER[index].selectors],
    `${partial}: rules do not match the canonical cascade order`
  );
  concatenated.push(...actual);
}

// 5. Ningun selector se repite entre secciones y el recuento sigue siendo el historico.
const individual = concatenated.flatMap((selector) => selector.split(',').map((part) => part.trim()));
assert.equal(individual.length, SELECTOR_COUNT, 'canonical selector count changed');
assert.equal(new Set(individual).size, SELECTOR_COUNT, 'selector duplicated across sections');

// 6. Contrato de barrel del directorio partido.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, ext: '.css' });

console.log('=== P2.9 Oleada 2I Modularity Suite (canonical modal CSS) ===');
console.log(`  [OK] 1. ${BARREL} is an ${lineCount(barrelCss)}-line orchestrator over ${PARTIALS.length} partials`);
console.log(`  [OK] 2. ${totalLines} CSS lines split, every partial < 200, balanced and token-only`);
console.log(`  [OK] 3. ${concatenated.length} rules match the historical cascade order in all ${PARTIALS.length} sections`);
console.log(`  [OK] 4. ${individual.length} unique selectors, zero duplicates across partials, barrel covered`);
console.log('=== ALL P2.9 OLEADA 2I MODULAR CHECKS PASSED ===');
