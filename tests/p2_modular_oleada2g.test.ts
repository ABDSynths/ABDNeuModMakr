import assert from 'node:assert/strict';
import path from 'node:path';
import {
  appI18n,
  getAppLocale,
  isEs,
  LEGACY_STORAGE_KEYS_LOCALE,
  onAppLocaleChange,
  setAppLocale,
  STORAGE_KEY_LOCALE,
  tApp,
} from '../src/core/i18n.ts';
import type { AppLocale } from '../src/core/i18n.ts';
import { NEUMODMAKR_LOCALES } from '../src/core/i18n/dictionary.ts';
import * as bankDrawer from '../src/core/i18n/locales/bankDrawer.ts';
import * as navbar from '../src/core/i18n/locales/navbar.ts';
import * as processPanel from '../src/core/i18n/locales/processPanel.ts';
import * as ribbonKeyboard from '../src/core/i18n/locales/ribbonKeyboard.ts';
import * as spectralView from '../src/core/i18n/locales/spectralView.ts';
import * as telemetryDrawer from '../src/core/i18n/locales/telemetryDrawer.ts';
import * as terms from '../src/core/i18n/locales/terms.ts';
import * as zoneInspector from '../src/core/i18n/locales/zoneInspector.ts';
import type { LocaleDict } from '../src/core/i18n/types.ts';
import { assertConsumersDeclared, barrelExports } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const I18N_DIR = 'src/core/i18n';
const BARREL = 'src/core/i18n.ts';
const APP_SECTIONS = ['musicianTerms', 'settings', 'aiStatus', 'navbar', 'processPanel', 'zoneRibbon',
  'keyboardStrip', 'zoneInspector', 'spectralView', 'bankDrawer', 'telemetryDrawer'];
const PUBLIC_EXPORTS = ['AppLocale', 'STORAGE_KEY_LOCALE', 'LEGACY_STORAGE_KEYS_LOCALE', 'appI18n',
  'getAppLocale', 'isEs', 'setAppLocale', 'onAppLocaleChange', 'tApp'];
const MODULES: Record<string, Record<string, LocaleDict>> = {
  bankDrawer,
  navbar,
  processPanel,
  ribbonKeyboard,
  spectralView,
  telemetryDrawer,
  terms,
  zoneInspector,
};

/** Rutas de hoja ordenadas: la unidad que debe cuadrar entre idiomas. */
function leafPaths(dict: LocaleDict, prefix = ''): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(dict)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.push(full);
    else out.push(...leafPaths(value, full));
  }
  return out.sort();
}

// 1. Todo modulo de la oleada: < 200 lineas y cero any.
const moduleFiles = walk(I18N_DIR);
for (const rel of moduleFiles) {
  const lines = lineCount(read(rel));
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  assert.equal(/:\s*any\b|as\s+any\b/.test(read(rel)), false, `${rel} must have zero any`);
}

// 2. i18n.ts sobrevive como barrel delgado: solo re-exporta, sin logica propia.
const barrelText = read(BARREL);
const barrelLines = lineCount(barrelText);
const publicSymbols = barrelExports(BARREL).size;
assert.ok(barrelLines < 30, `${BARREL} should stay below 30 lines (${barrelLines})`);
assert.equal(barrelText.includes('export *'), false, 'barrel must use explicit re-exports');
assert.equal(/^export (?:const|function|class) /m.test(barrelText), false, 'barrel must not declare values');
for (const name of PUBLIC_EXPORTS) assert.ok(barrelText.includes(name), `barrel missing ${name}`);

// 3. Cada seccion vive en un unico modulo y en ambos idiomas.
const sectionsByLocale: Record<string, string[]> = { EN: [], ES: [] };
for (const [file, mod] of Object.entries(MODULES)) {
  const entries = Object.entries(mod);
  assert.ok(entries.length > 0, `${file} exports nothing`);
  for (const [name, dict] of entries) {
    const match = /^(.*)_(EN|ES)$/.exec(name);
    assert.ok(match, `${file} export ${name} must end in _EN or _ES`);
    assert.ok(Object.keys(dict).length > 0, `${file}.${name} is empty`);
    const section = match[1].toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    sectionsByLocale[match[2]].push(section);
  }
}
for (const locale of ['EN', 'ES']) {
  const sections = sectionsByLocale[locale];
  assert.equal(new Set(sections).size, sections.length, `${locale} section duplicated across modules`);
  assert.deepEqual([...sections].sort(), [...APP_SECTIONS].sort(), `${locale} sections do not match the app dictionary`);
}

// 4. Paridad EN/ES: mismo arbol, mismas hojas, ninguna cadena vacia.
for (const locale of ['en', 'es'] as AppLocale[]) {
  assert.deepEqual(Object.keys(NEUMODMAKR_LOCALES[locale]).sort(), [...APP_SECTIONS].sort(), `${locale} sections`);
}
const enPaths = leafPaths(NEUMODMAKR_LOCALES.en);
assert.deepEqual(leafPaths(NEUMODMAKR_LOCALES.es), enPaths, 'EN and ES must expose identical key paths');
assert.ok(enPaths.length >= 250, `dictionary shrank unexpectedly (${enPaths.length} leaves)`);
for (const locale of ['en', 'es'] as AppLocale[]) {
  setAppLocale(locale);
  for (const keyPath of enPaths) {
    const value = tApp(keyPath);
    assert.equal(typeof value, 'string', `${locale}.${keyPath} is not a string`);
    assert.ok(value.trim().length > 0, `${locale}.${keyPath} is empty`);
  }
}

// 5. Contrato runtime preservado: claves, interpolacion y suscriptores.
assert.equal(STORAGE_KEY_LOCALE, 'abdsynths.locale');
assert.deepEqual([...LEGACY_STORAGE_KEYS_LOCALE], ['abd_locale', 'neumodmakr.locale']);
for (const method of ['initI18n', 'getLocale', 'setLocale', 'onLocaleChange', 't']) {
  assert.equal(typeof appI18n[method as keyof typeof appI18n], 'function', `appI18n.${method} missing`);
}
const original: AppLocale = getAppLocale();
const seen: AppLocale[] = [];
const off = onAppLocaleChange((locale) => seen.push(locale));
setAppLocale('en');
assert.equal(getAppLocale(), 'en');
assert.equal(isEs(), false);
assert.equal(tApp('navbar.menuFile'), 'File');
assert.equal(tApp('aiStatus.activeBadge', { mode: 'BRIDGE', active: 2, total: 8 }), 'AI: BRIDGE (2/8)');
setAppLocale('es');
assert.equal(isEs(), true);
assert.equal(tApp('navbar.menuFile'), 'Archivo');
assert.equal(tApp('aiStatus.activeBadge', { mode: 'NUBE', active: 3, total: 8 }), 'IA: NUBE (3/8)');
assert.equal(tApp('missing.path'), 'missing.path', 'unknown keys must fall back to the path');
assert.deepEqual(seen, ['en', 'es'], 'locale subscribers must fire once per real change');
off();
setAppLocale(original);

// 6. Grafo interno aciclico y cerrado: solo depende de si mismo y del paquete shared.
const FILE_OF = new Map(moduleFiles.map((rel) => [path.posix.basename(rel, '.ts'), rel]));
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
  const deps = [...read(FILE_OF.get(mod) ?? '').matchAll(/from '(\.[^']+)\.ts'/g)].map((m) =>
    path.posix.basename(m[1]),
  );
  for (const dep of deps) {
    assert.ok(FILE_OF.has(dep), `${mod} imports unknown module '${dep}'`);
    visit(dep, [...trail, mod]);
  }
  state.set(mod, 'done');
}
for (const mod of FILE_OF.keys()) visit(mod, []);
assert.deepEqual(cycles, [], `import cycles: ${cycles.join(' | ')}`);

// 7. Todo simbolo que los consumidores importan del barrel sigue existiendo.
//    Normalizacion compartida con `support/barrels.ts`: `../core/i18n` y
//    `../core/i18n.ts` cuentan como el mismo barrel.
const consumerSymbols = assertConsumersDeclared({ barrel: BARREL, dir: I18N_DIR });

console.log('=== P2.6 Oleada 2G Modularity Suite (core/i18n) ===');
console.log(`  [OK] 1-2. ${moduleFiles.length} modules < 200 L, any-free; barrel ${barrelLines} L, ${publicSymbols} public symbols`);
console.log(`  [OK] 3-4. 11 sections, one module each; EN/ES parity over ${enPaths.length} leaves, none empty`);
console.log(`  [OK] 5-7. runtime contract preserved; acyclic graph; ${consumerSymbols} consumer symbols exported`);
console.log('=== ALL P2.6 OLEADA 2G MODULAR CHECKS PASSED ===');
