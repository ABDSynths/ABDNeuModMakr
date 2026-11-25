import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as modelImportBarrel from '../src/core/import/modelImportService.ts';
import { buildNavbarMenus } from '../src/ui/navbar/menusBuilder.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { PANELS_CONFIG_ORDER } from './support/cssOrderPanelsConfig.ts';
import { assertSectionOrder } from './support/cssSections.ts';
import { ROOT, lineCount, read } from './support/sourceScan.ts';

const OLEADA_2D_MODULES = [
  'src/ui/Navbar.ts',
  'src/ui/navbar/types.ts',
  'src/ui/navbar/menusBuilder.ts',
  'src/ui/navbar/actionDispatcher.ts',
  'src/ui/navbar/docModal.ts',
  'src/ui/navbar/mountBindings.ts',
  'src/ui/navbar/hudRenderer.ts',
  'src/core/import/modelImportService.ts',
  'src/core/import/model/types.ts',
  'src/core/import/model/audioFilesHelpers.ts',
  'src/core/import/model/importAudioFiles.ts',
  'src/core/import/model/sphereSummary.ts',
  'src/core/import/model/legacyZoneBuilder.ts',
  'src/core/import/model/sessionHydrator.ts',
  'src/core/import/model/importModelFiles.ts',
  'src/styles/11-panels-config.css',
  'src/styles/panels-config/01-process-hud-cards.css',
  'src/styles/panels-config/02-hud-summary-status.css',
  'src/styles/panels-config/03-model-config-modal.css',
  'src/styles/panels-config/04-metadata-tags.css',
  'src/styles/panels-config/05-cover-artwork.css',
  'src/styles/panels-config/06-drawer-autoslicer.css',
];

for (const rel of OLEADA_2D_MODULES) {
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing Oleada 2D module: ${rel}`);
  const text = read(rel);
  const lines = lineCount(text);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  if (rel.endsWith('.ts')) {
    assert.equal(/:\s*any\b|as\s+any\b/.test(text), false, `${rel} must have zero any`);
  }
  if (rel.endsWith('.css')) {
    // 11-panels-config.css es el orquestador de la oleada: su trabajo es importar.
    assertCssPartial(rel, text, { allowImports: rel === 'src/styles/11-panels-config.css' });
  }
}

const cssOrch = read('src/styles/11-panels-config.css');
const panelImports = [...cssOrch.matchAll(/@import '\.\/panels-config\/([A-Za-z0-9_-]+)\.css';/g)].map((m) => m[1]);
assert.deepEqual(
  panelImports,
  PANELS_CONFIG_ORDER.map((entry) => entry.partial),
  '11-panels-config.css must import every partial once in cascade order'
);
const panelRules = assertSectionOrder('src/styles/panels-config', PANELS_CONFIG_ORDER);

assert.equal(typeof modelImportBarrel.importAudioFiles, 'function');
assert.equal(typeof modelImportBarrel.importModelFiles, 'function');
assert.equal(typeof modelImportBarrel.importSamplesFromFolder, 'function');
assert.equal(typeof modelImportBarrel.maybeAutoDeriveModelName, 'function');
assert.equal(modelImportBarrel.MAX_IMPORT_FILES, 128);

const menusEs = buildNavbarMenus('es');
assert.equal(menusEs.length, 5);

console.log('=== P2.3 Oleada 2D Modularity Suite (Navbar + modelImportService + 11-panels-config.css) ===');
console.log(`  [OK] 1. All ${OLEADA_2D_MODULES.length} Oleada 2D modules strictly < 200 lines & hygiene compliant`);
console.log(
  `  [OK] 2. 11-panels-config.css orchestrates ${PANELS_CONFIG_ORDER.length} partials; ${panelRules} rules sit in their section`
);
console.log('  [OK] 3. modelImportService barrel & buildNavbarMenus verified');
console.log('=== ALL P2.3 OLEADA 2D MODULAR CHECKS PASSED ===');
