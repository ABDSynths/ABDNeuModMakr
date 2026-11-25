import assert from 'node:assert/strict';
import { ProcessPanel } from '../src/ui/ProcessPanel.ts';
import type { ParameterSetInfo, ProcessConfig, Zone } from '../src/core/types.ts';
import type { ProcessPanelState } from '../src/ui/process/types.ts';
import type { ProcessViewData } from '../src/ui/process/viewData.ts';
import { resolveSufficientDataStatus } from '../src/ui/process/status.ts';
import { renderExpanded } from '../src/ui/process/expandedView.ts';
import { renderRail } from '../src/ui/process/railView.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/ui/ProcessPanel.ts';
const DIR = 'src/ui/process';
const SHELL_MAX_LINES = 200;
const BACKLOG_CEILING = 0;

const CONFIG: ProcessConfig = { modelNumber: 7, modelName: 'Demo', complexity: 6, parameterSet: 1 };
const SETS: ParameterSetInfo[] = [{ id: 1, name: 'Set One', description: 'd', category: 'Neutral' }];

const zone = (sampleLow: string | null): Zone => ({
  id: 'z1',
  lowKey: 0,
  rootKey: 60,
  highKey: 127,
  sampleLow,
  sampleHigh: null,
  detune: 0,
  volume: 0,
  pan: 0,
});

const stateOf = (overrides: { zones?: Zone[]; coverageErrors?: string[]; modelName?: string } = {}): ProcessPanelState => ({
  currentConfig: { ...CONFIG, modelName: overrides.modelName ?? CONFIG.modelName },
  parameterSets: SETS,
  coverageErrors: overrides.coverageErrors ?? [],
  zones: overrides.zones ?? [zone('low.wav')],
  isConvertingCover: false,
  isCollapsed: false,
});

// 1. Todos los módulos del directorio son < 200 líneas y están limpios.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
  assert.equal(/core\/dsp\//.test(text), false, `${rel} must not import DSP directly`);
}
console.log(`  [OK] 1. ${modules.length} process modules strictly < 200 lines, any-free and off the DSP boundary`);

// 2. La fachada conserva su API pública y delega en los módulos extraídos.
const shell = read(SHELL);
assert.ok(lineCount(shell) < SHELL_MAX_LINES, `${SHELL} should stay below ${SHELL_MAX_LINES} lines`);
for (const method of ['getIsCollapsed', 'toggleCollapse', 'setCoverConverting', 'setConfig', 'setValidation', 'getSufficientDataStatus']) {
  assert.equal(typeof (ProcessPanel.prototype as unknown as Record<string, unknown>)[method], 'function', `${SHELL} lost ${method}`);
}
for (const delegation of [
  "from './process/types'",
  'renderRail(state, view, status)',
  'renderExpanded(state, view, status)',
  'bindRailEvents(',
  'bindExpandedEvents(',
  'resolveSufficientDataStatus(this.snapshot())',
]) {
  assert.ok(shell.includes(delegation), `${SHELL} must delegate via ${delegation}`);
}
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line facade with 6 public methods intact`);

// 3. La regla de suficiencia es pura y sigue el orden original de guardas.
assert.equal(resolveSufficientDataStatus(stateOf()).canGenerate, true);
assert.equal(resolveSufficientDataStatus(stateOf({ zones: [] })).canGenerate, false);
const missing = resolveSufficientDataStatus(stateOf({ zones: [zone('a.wav'), zone(null)] }));
assert.equal(missing.canGenerate, false);
assert.match(missing.notice, /1 (zona|zone)/i);
assert.equal(resolveSufficientDataStatus(stateOf({ coverageErrors: ['Coverage gap'] })).notice, 'Coverage gap');
assert.equal(resolveSufficientDataStatus(stateOf({ modelName: '   ' })).canGenerate, false);
assert.equal(resolveSufficientDataStatus(stateOf({ zones: [zone(null)] })).canGenerate, false);
console.log('  [OK] 3. Sufficiency guards: ready, no zones, missing samples, coverage errors and blank name');

// 4. Ambas vistas renderizan los mismos anclajes y nunca filtran valores rotos.
const view: ProcessViewData = {
  isExt: true,
  activeName: 'Demo',
  activeSet: SETS[0],
  recDepth: 32,
  tagCount: 2,
  aiStatus: {
    mode: 'offline',
    badgeText: 'Off',
    pillClass: 'is-ai-off',
    cardBadgeText: 'Off',
    cardSubtitle: 'Deterministic DSP',
    tooltip: 'AI off',
    activeStageCount: 0,
    totalStageCount: 8,
  },
  isAi: false,
  es: true,
  editLabel: 'Editar',
  settingsLabel: 'Ajustes',
};
const status = resolveSufficientDataStatus(stateOf());
const rail = renderRail(stateOf(), view, status);
const expanded = renderExpanded(stateOf(), view, status);
for (const id of ['btn-expand-sidebar', 'btn-cta-process-mini', 'rail-btn-model', 'rail-btn-ai']) {
  assert.ok(rail.includes(`id="${id}"`), `rail lost #${id}`);
}
assert.equal((rail.match(/class="rail-icon-btn/g) ?? []).length, 7, 'rail must keep its 7 icon buttons');
for (const id of ['btn-cta-process', 'btn-collapse-sidebar', 'hud-card-model', 'hud-card-engine', 'hud-card-metadata', 'hud-card-artwork', 'hud-card-ai']) {
  assert.ok(expanded.includes(`id="${id}"`), `expanded HUD lost #${id}`);
}
for (const html of [rail, expanded]) {
  assert.equal(/undefined|NaN/.test(html), false, 'rendered markup must not leak undefined/NaN');
}
console.log('  [OK] 4. Rail and HUD keep their anchors, 7 rail icons and clean interpolation');

// 5. Barrel cubierto y registrado en el contrato project-wide.
assertBarrelCoverage({
  barrel: SHELL,
  dir: DIR,
  private: [
    'constants',
    'expandedEvents',
    'expandedHeader',
    'expandedView',
    'hudIdentityEngine',
    'hudMetaArtwork',
    'railEvents',
    'railView',
    'status',
    'viewData',
  ],
});
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes("B('src/ui/ProcessPanel.ts', 'src/ui/process'"),
  'the barrels contract must register the ProcessPanel barrel'
);
console.log('  [OK] 5. Barrel coverage declared and registered for src/ui/process');

// 6. Backlog >= 500: la fachada sale de la franja y los techos bajan a 9.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [guard, token] of [
  ['tests/p2_modular_oleada2e.test.ts', `const MAX_LEGACY_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2j.test.ts', `const MAX_OVER_500 = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2l.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2m.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2n.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
  ['tests/p2_modular_oleada2o.test.ts', `const BACKLOG_CEILING = ${BACKLOG_CEILING};`],
] as const) {
  assert.ok(read(guard).includes(token), `${guard} ceiling must stay at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. >= 500 line backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.19 OLEADA 2P MODULAR CHECKS PASSED ===');
