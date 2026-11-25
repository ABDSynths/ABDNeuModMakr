import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_FAMILIES, ThemeController } from '../src/app/bootstrap/themeController.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function countLines(filePath: string): number {
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;
}

console.log('=== P2.3 Oleada 1B Modularity Suite (src/main.ts -> src/app/bootstrap/) ===');

const EXPECTED_BOOTSTRAP_FILES = [
  'src/main.ts',
  'src/app/bootstrap/appActions.ts',
  'src/app/bootstrap/appContext.ts',
  'src/app/bootstrap/copilotNavigate.ts',
  'src/app/bootstrap/coreEventsAndRefresh.ts',
  'src/app/bootstrap/processExecution.ts',
  'src/app/bootstrap/themeController.ts',
  'src/app/bootstrap/wireAppControllers.ts',
  'src/app/bootstrap/wireBankAxionik.ts',
  'src/app/bootstrap/wireBankDrawer.ts',
  'src/app/bootstrap/wireCopilot.ts',
  'src/app/bootstrap/wireInspector.ts',
  'src/app/bootstrap/wireInspectorExtended.ts',
  'src/app/bootstrap/wireKeyboard.ts',
  'src/app/bootstrap/wireModalsCore.ts',
  'src/app/bootstrap/wireModalsImport.ts',
  'src/app/bootstrap/wireModalsMedia.ts',
  'src/app/bootstrap/wireMusicianWizard.ts',
  'src/app/bootstrap/wireWorkspacePanels.ts',
];

const anyRegex = /(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/;
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;

for (const rel of EXPECTED_BOOTSTRAP_FILES) {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Missing modular bootstrap file: ${rel}`);
  const lines = countLines(full);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);

  const raw = fs.readFileSync(full, 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.equal(anyRegex.test(code), false, `Explicit any found in ${rel}`);
  assert.equal(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem|clear)\b/.test(code), false, `Direct storage access in ${rel}`);
  assert.equal(/\bwindow\.(prompt|alert|confirm)\s*\(/.test(code), false, `Blocking window dialog in ${rel}`);
  assert.equal(glyphRegex.test(raw), false, `Emoji/glyph found in ${rel}`);
}
console.log('  [OK] 1. src/main.ts and 18 src/app/bootstrap/*.ts modules verified (< 200 lines, strict hygiene)');

// 2. Functional test of ThemeController in headless Node
const theme = new ThemeController();
assert.equal(theme.resolveActiveTheme(), 'neuron-light');
const seen: string[] = [];
theme.setOnApplied((s) => seen.push(`${s.family}:${s.mode}:${s.theme}`));

theme.setMode('dark');
assert.equal(theme.resolveActiveTheme(), 'neuron-dark');
theme.setFamily('virus-snow');
assert.equal(theme.resolveActiveTheme(), 'virus-snow-dark');
theme.toggleMode();
assert.equal(theme.resolveActiveTheme(), 'virus-snow');

const expectedPairs: Record<(typeof THEME_FAMILIES)[number], [string, string]> = {
  neuron: ['neuron-light', 'neuron-dark'],
  'virus-snow': ['virus-snow', 'virus-snow-dark'],
  audiolab: ['audiolab-light', 'audiolab'],
  ms2000: ['ms2000-light', 'ms2000'],
  advanced: ['advanced-light', 'advanced'],
  cz101: ['cz101-light', 'cz101'],
};
for (const family of THEME_FAMILIES) {
  theme.setFamily(family);
  theme.setMode('light');
  assert.equal(theme.resolveActiveTheme(), expectedPairs[family][0]);
  theme.setMode('dark');
  assert.equal(theme.resolveActiveTheme(), expectedPairs[family][1]);
}
theme.cycleFamily();
assert.equal(theme.getCurrentFamily(), 'neuron');
assert.ok(seen.length >= 15);
console.log('  [OK] 2. ThemeController family/mode state transitions verified across 6 hardware families');

console.log('=== ALL P2.3 OLEADA 1B MODULAR CHECKS PASSED ===');
