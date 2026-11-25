import assert from 'node:assert/strict';
import { MenuActions, type MenuContext } from '../src/app/menuActions.ts';
import type { NavbarHandlers } from '../src/ui/Navbar.ts';
import { assertBarrelCoverage, barrelExports } from './support/barrels.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';
const ACTIONS = 'src/app/actions';
const TAKES = 'src/ui/recorder/takes';
const MENU_BARREL = 'src/app/menuActions.ts';
const TAKES_BARREL = 'src/ui/recorder/takeOps.ts';

const TAKE_EXPORTS = [
  'applyAiEnhanceToTake',
  'applyAlgorithmicDenoiseToTake',
  'applyDspDenoiseToTake',
  'applyNormalizeAndDcBlockToTake',
  'applyTrimSilenceToTake',
  'auditionSelectedRegion',
  'auditionTake',
  'captureNoisePrintFromSelection',
  'deleteTake',
  'downloadTake',
  'finishTake',
  'getAiDenoiseActionContext',
  'injectTakeIntoSession',
  'pushUndoSnapshot',
  'rebuildTakeFromChannels',
  'selectTake',
  'sendTakeToChopper',
  'undoTakeEdit',
];

/** Miembros obligatorios de `NavbarHandlers`: si uno se pierde al partir, falla. */
const REQUIRED_HANDLERS: (keyof NavbarHandlers)[] = [
  'onNewSession',
  'onOpenSession',
  'onSaveSession',
  'onImportSamples',
  'onImportFolder',
  'onImportByName',
  'onImportModelFolder',
  'onImportModel',
  'onExportModel',
  'onExportZoneAiff',
  'onUndo',
  'onRedo',
  'onAddZone',
  'onRemoveZone',
  'onClearZones',
  'onAutoRepairCoverage',
  'onStartProcess',
  'onValidateCoverage',
  'onSetTargetFormat',
  'onToggleZoneDrawer',
  'onToggleSpectral',
  'onToggleBank',
  'onToggleLogs',
  'onSelectTheme',
  'onToggleTheme',
];

const MENU_METHODS = [
  'saveSession',
  'saveSessionAs',
  'exportModel',
  'exportModelAs',
  'exportZoneAiff',
  'saveToAxionikDb',
  'saveToAxionikDbAs',
  'buildNavbarHandlers',
  'bindUnsavedChangesGuard',
  'performUndo',
  'performRedo',
  'bindKeyboardShortcuts',
  'handleGlobalKeydown',
];

// 1. Modulos nuevos: < 200 lineas, cero any y cero colores crudos.
let moduleCount = 0;
for (const dir of [ACTIONS, TAKES]) {
  for (const rel of walk(dir)) {
    moduleCount++;
    const text = read(rel);
    const lines = lineCount(text);
    assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
    assert.equal(/:\s*any\b|as\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
    assert.deepEqual(findLiteralColors(text, { names: false }), [], `${rel} must use theme tokens`);
  }
}

// 2. Los dos originales sobreviven como barrel/orquestador delgado.
for (const rel of [MENU_BARREL, TAKES_BARREL]) {
  const lines = lineCount(read(rel));
  assert.ok(lines < 200, `${rel} should stay below 200 lines (${lines})`);
}

// 3. El barrel de takes cubre su directorio y conserva los 18 exports publicos.
assertBarrelCoverage({ barrel: TAKES_BARREL, dir: TAKES });
assert.deepEqual(
  [...barrelExports(TAKES_BARREL)].sort(),
  [...TAKE_EXPORTS].sort(),
  `${TAKES_BARREL} public surface changed`
);

// 4. API de MenuActions intacta y handlers de navbar completos.
const menu = new MenuActions({} as MenuContext);
for (const method of MENU_METHODS) {
  const value = (menu as unknown as Record<string, unknown>)[method];
  assert.equal(typeof value, 'function', `MenuActions.${method} is missing`);
}
const handlers = menu.buildNavbarHandlers();
for (const key of REQUIRED_HANDLERS) {
  assert.equal(typeof handlers[key], 'function', `NavbarHandlers.${key} is missing`);
}
assert.equal(Object.keys(handlers).length, 54, 'navbar handler count changed');

console.log('=== P2.8 Oleada 2H Modularity Suite (menuActions + recorder takes) ===');
console.log(`  [OK] 1. ${moduleCount} new modules < 200 lines, any-free and token-only`);
console.log('  [OK] 2. menuActions.ts and takeOps.ts stay under 200 lines as barrel/orchestrator');
console.log(`  [OK] 3. ${TAKE_EXPORTS.length} recorder take symbols re-exported once each`);
console.log(`  [OK] 4. MenuActions keeps ${MENU_METHODS.length} methods and all ${REQUIRED_HANDLERS.length}/54 navbar handlers`);
console.log('=== ALL P2.8 OLEADA 2H MODULAR CHECKS PASSED ===');
