import assert from 'node:assert/strict';
import path from 'node:path';
import * as typesBarrel from '../src/core/types.ts';
import { ARTWORK_PROVIDERS } from '../src/ui/cover/providers.ts';
import { assertConsumersDeclared, barrelExports } from './support/barrels.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { SETTINGS_MODAL_ORDER } from './support/cssOrderSettingsModal.ts';
import { assertSectionOrder } from './support/cssSections.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const TYPES_DIR = 'src/core/types';
const TYPES_BARREL = 'src/core/types.ts';
const COVER_BARREL = 'src/ui/AiCoverGeneratorModal.ts';
const SETTINGS_DIR = 'src/styles/settings-modal';
const SETTINGS_BARREL = 'src/styles/10-settings-modal.css';

const SPLIT_DIRS = [TYPES_DIR, 'src/ui/cover', SETTINGS_DIR];

/** Originales que sobreviven como barrel/orquestador (maximo en lineas). */
const BARRELS: Record<string, number> = {
  [TYPES_BARREL]: 40,
  [COVER_BARREL]: 25,
  [SETTINGS_BARREL]: 20,
};

// 0. Control negativo del guard de color: sin este fixture, un `findLiteralColors`
//    que devolviera siempre `[]` dejaria la seccion 1 en verde sin comprobar nada.
const COLOR_FIXTURE = `
.fixture {
  color: oklch(0.7 0.12 200);
  background: oklab(0.7 0.1 0.1);
  border-color: hsl(200 50% 40%);
  outline-color: hwb(200 10% 20%);
  caret-color: lab(50% 40 59.5);
  text-decoration-color: lch(50% 40 200);
  accent-color: rgb(10 20 30 / 50%);
  fill: #a1b2c3;
  stroke: rebeccapurple;
  box-shadow: 0 0 1px color(display-p3 1 0 0);
  backdrop-filter: color-mix(in srgb, var(--token) 22%, transparent);
  white-space: nowrap;
}
#badge {
  color: var(--token);
}`;
// Lista exacta: cada forma literal se caza y nada mas; `var(--token)`, `color-mix`,
// `white-space` y `transparent` no pueden aparecer.
assert.deepEqual(
  findLiteralColors(COLOR_FIXTURE),
  ['#a1b2c3', 'color(', 'hsl(', 'hwb(', 'lab(', 'lch(', 'oklab(', 'oklch(', 'rebeccapurple', 'rgb('],
  'color guard must catch hex, every absolute color function and named colors'
);

// 1. Todo modulo de la oleada: < 200 lineas, sin any TS, sin DSP en UI, CSS con tokens.
let moduleCount = 0;
for (const dir of SPLIT_DIRS) {
  for (const rel of walk(dir, ['.ts', '.css'])) {
    moduleCount++;
    const text = read(rel);
    const lines = lineCount(text);
    assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
    if (rel.endsWith('.ts')) {
      assert.equal(/:\s*any\b|as\s+any\b/.test(text), false, `${rel} must have zero any`);
    } else {
      assertCssPartial(rel);
    }
    if (dir === 'src/ui/cover') {
      assert.equal(/core\/dsp\//.test(text), false, `${rel} must not import DSP directly`);
    }
  }
}

// 2. Los originales sobreviven como barrels/orquestadores delgados.
for (const [rel, max] of Object.entries(BARRELS)) {
  const lines = lineCount(read(rel));
  assert.ok(lines < max, `${rel} should stay below ${max} lines (${lines})`);
}

// 3. Barrel de core/types: solo re-exports, un modulo por linea y cobertura exacta.
const typesBarrelText = read(TYPES_BARREL);
const TYPE_MODULES: string[] = [];
for (const raw of typesBarrelText.split('\n')) {
  const statement = raw.trim();
  if (!statement || statement.startsWith('//')) continue;
  const match = /^export \* from '\.\/types\/([A-Za-z0-9_]+)\.ts';$/.exec(statement);
  assert.ok(match, `${TYPES_BARREL} may only re-export domain modules, found: ${statement}`);
  TYPE_MODULES.push(match[1]);
}
const typeDirModules = walk(TYPES_DIR).map((rel) => path.posix.basename(rel, '.ts')).sort();
assert.deepEqual([...TYPE_MODULES].sort(), typeDirModules, `${TYPES_BARREL} must re-export every module exactly once`);

// 4. Barrel del modal de portadas: superficie publica exacta (sin simbolos de mas ni de menos).
assert.deepEqual(
  [...barrelExports(COVER_BARREL)].sort(),
  ['ARTWORK_PROVIDERS', 'AiCoverGeneratorModal', 'AiCoverGeneratorModalContext', 'ArtworkProviderOption'],
  `${COVER_BARREL} public surface changed`
);

// 5. Orquestador CSS: cada parcial una sola vez, en orden, y con sus reglas en su seccion.
const settingsImports = [...read(SETTINGS_BARREL).matchAll(/@import '\.\/settings-modal\/([A-Za-z0-9_-]+)\.css';/g)].map(
  (m) => m[1]
);
assert.deepEqual(
  settingsImports,
  SETTINGS_MODAL_ORDER.map((entry) => entry.partial),
  `${SETTINGS_BARREL} must import every partial once in cascade order`
);
const settingsRules = assertSectionOrder(SETTINGS_DIR, SETTINGS_MODAL_ORDER);

// 6. Contratos runtime preservados.
assert.equal(typesBarrel.DEFAULT_AI_ASSISTANCE_CONFIG.enabled, false);
assert.equal(typesBarrel.DEFAULT_AI_ASSISTANCE_CONFIG.masterWave, 'dsp');
assert.equal(typesBarrel.DEFAULT_UNIFIED_SURFACE_CONFIG.topologyMode, 'auto');
assert.equal(typesBarrel.DEFAULT_UNIFIED_SURFACE_CONFIG.formantLock01, 1);
assert.equal(typesBarrel.DEFAULT_UNIFIED_SURFACE_CONFIG.tempoSync?.enabled, false);
assert.equal(ARTWORK_PROVIDERS.length, 8);
assert.deepEqual(ARTWORK_PROVIDERS.slice(0, 2).map((p) => p.id), ['procedural', 'bridge']);
assert.equal(new Set(ARTWORK_PROVIDERS.map((p) => p.id)).size, ARTWORK_PROVIDERS.length);

// 7. Grafo de core/types aciclico y cerrado dentro del directorio.
function localDeps(mod: string): string[] {
  return [...read(`${TYPES_DIR}/${mod}.ts`).matchAll(/from '\.\/([A-Za-z0-9_]+)\.ts'/g)].map((m) => m[1]);
}
const state = new Map<string, 'visiting' | 'done'>();
const cycles: string[] = [];
function visit(mod: string, trail: string[]): void {
  const current = state.get(mod);
  if (current === 'done') return;
  if (current === 'visiting') {
    cycles.push([...trail, mod].join(' -> '));
    return;
  }
  state.set(mod, 'visiting');
  for (const dep of localDeps(mod)) {
    assert.ok(TYPE_MODULES.includes(dep), `${mod} imports a module the barrel does not re-export: '${dep}'`);
    visit(dep, [...trail, mod]);
  }
  state.set(mod, 'done');
}
for (const mod of TYPE_MODULES) visit(mod, []);
assert.deepEqual(cycles, [], `import cycles: ${cycles.join(' | ')}`);

// 8. Todo simbolo importado de core/types desde src/ o tests/ sigue declarado.
//    El escaneo normaliza el especificador y vive en `support/barrels.ts`, compartido
//    con la suite project-wide, para que `../core/types` y `../core/types.ts` cuenten igual.
const consumerSymbols = assertConsumersDeclared({ barrel: TYPES_BARREL, dir: TYPES_DIR });

console.log('=== P2.5 Oleada 2F Modularity Suite (types + AI cover modal + settings CSS) ===');
console.log('  [OK] 0. Color guard fixture: rgb/hsl/hwb/lab/lch/oklab/oklch/color(), hex and names caught; var(), color-mix(), white-space and transparent spared');
console.log(`  [OK] 1. ${moduleCount} modules < 200 lines, any-free, UI/DSP boundary and CSS tokens clean`);
console.log('  [OK] 2. 3 original files survive as thin barrels/orchestrators');
console.log('  [OK] 3. core/types barrel re-exports exactly its directory, one line per module');
console.log('  [OK] 4. cover barrel keeps its four public symbols');
console.log(
  `  [OK] 5. settings orchestrator imports ${SETTINGS_MODAL_ORDER.length} partials in cascade order; ${settingsRules} rules in place`
);
console.log('  [OK] 6. Runtime contracts preserved (types defaults + artwork provider catalogue)');
console.log(`  [OK] 7. core/types import graph is acyclic (${TYPE_MODULES.length} modules)`);
console.log(`  [OK] 8. ${consumerSymbols} consumed type symbols still declared by the barrel`);
console.log('=== ALL P2.5 OLEADA 2F MODULAR CHECKS PASSED ===');
