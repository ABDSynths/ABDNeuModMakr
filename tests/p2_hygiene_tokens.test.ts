import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssBraceError } from './support/cssBraces.ts';
import { findLiteralColors } from './support/cssColors.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__pycache__' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function stripCssComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

function stripTsBlockComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

console.log('=== P2.2 Hygiene, Theme Tokens, Zero-any & Cleanup Suite ===');

// 1. Todo src/styles, no solo los directorios de oleada: llaves equilibradas y cero
//    colores literales (hex, funciones y nombres) via los guards compartidos. La
//    unica regla propia es la de canales sueltos como fallback de `var()`, que no
//    es un color literal y por eso `findLiteralColors` no la cubre.
const cssFiles = walkFiles(path.join(ROOT, 'src', 'styles'), ['.css']);
assert.ok(cssFiles.length >= 10, 'Expected src/styles CSS modules');
const cssGuardHits: string[] = [];
for (const file of cssFiles) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const css = stripCssComments(fs.readFileSync(file, 'utf8'));
  const literals = findLiteralColors(css);
  if (literals.length > 0) cssGuardHits.push(`${rel}: literal colors ${literals.join(', ')}`);
  const braceError = cssBraceError(css);
  if (braceError) cssGuardHits.push(`${rel}: ${braceError}`);
  css.split(/\r?\n/).forEach((line, idx) => {
    if (/var\([^)]*,\s*\d+\s*,\s*\d+\s*,\s*\d+/.test(line)) {
      cssGuardHits.push(`${rel}:${idx + 1}: var() fallback con canales crudos: ${line.trim()}`);
    }
  });
}
assert.deepEqual(cssGuardHits, [], `CSS guard failures:\n${cssGuardHits.join('\n')}`);
console.log(
  `  [OK] 1. ${cssFiles.length} stylesheets under src/styles: balanced braces, zero literal colors, zero var() channel fallbacks`
);

// 2. Zero hardcoded #hex/rgba() in UI color helpers & index.html, and required tokens in vendor
for (const rel of ['src/ui/SpectralView.ts', 'src/ui/zoneInspector/drawerStateOps.ts', 'index.html']) {
  const text = stripTsBlockComments(fs.readFileSync(path.join(ROOT, rel), 'utf8')).replace(
    /<!--[\s\S]*?-->/g,
    ''
  );
  const hits: string[] = [];
  text.split(/\r?\n/).forEach((line, idx) => {
    const t = line.trim();
    if (t.startsWith('//')) return;
    if (/#[0-9a-fA-F]{3,8}\b/.test(line) || /\brgba?\(\s*\d/.test(line)) {
      hits.push(`${rel}:${idx + 1}: ${t}`);
    }
  });
  assert.deepEqual(hits, [], `Found hardcoded color literals in ${rel}:\n${hits.join('\n')}`);
}
const aliasesCss = fs.readFileSync(
  path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets', 'styles', 'tokens', 'palettes-aliases.css'),
  'utf8'
);
for (const tok of ['--color-ai', '--color-led-core-rgb', '--color-panel-surface-hover', '--bg-tint-overlay']) {
  assert.ok(aliasesCss.includes(tok), `Missing token ${tok} in vendor palettes-aliases.css`);
}
const bgCss = fs.readFileSync(
  path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets', 'styles', 'components', 'backgrounds.css'),
  'utf8'
);
assert.ok(bgCss.includes(':where([data-theme])'), 'backgrounds.css must use :where([data-theme])');
console.log('  [OK] 2. Zero hardcoded UI canvas/HTML colors & shared theme tokens verified');

// 3. Zero emojis or Unicode star/check/cross/warn status glyphs in src/**/*.ts, scripts/*.js, bridge/*.py
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const bridgePyFiles = walkFiles(path.join(ROOT, 'bridge'), ['.py']);
const glyphTargets = [
  ...walkFiles(path.join(ROOT, 'src'), ['.ts']),
  ...walkFiles(path.join(ROOT, 'scripts'), ['.js']),
  ...bridgePyFiles,
];
const glyphHits: string[] = [];
for (const file of glyphTargets) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (glyphRegex.test(line)) {
      glyphHits.push(`${path.relative(ROOT, file)}:${idx + 1}`);
    }
  });
}
assert.deepEqual(glyphHits, [], `Found residual emojis/glyphs at: ${glyphHits.join(', ')}`);
console.log('  [OK] 3. Zero emojis & Unicode status glyphs verified');

// 4. Zero `any` in src/**/*.ts, SettingsModalTab includes copilot, vite strictPort: true
const tsFiles = walkFiles(path.join(ROOT, 'src'), ['.ts']);
const anyHits: string[] = [];
for (const file of tsFiles) {
  const lines = stripTsBlockComments(fs.readFileSync(file, 'utf8')).split(/\r?\n/);
  lines.forEach((line, idx) => {
    const t = line.trim();
    if (t.startsWith('//') || t.startsWith('*')) return;
    if (/(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/.test(line)) {
      anyHits.push(`${path.relative(ROOT, file)}:${idx + 1}: ${t}`);
    }
  });
}
assert.deepEqual(anyHits, [], `Found explicit any usages:\n${anyHits.join('\n')}`);
const navbarTs = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'Navbar.ts'), 'utf8');
const settingsTypesTs = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'settings', 'types.ts'), 'utf8');
assert.ok(navbarTs.includes("from './settings/types'"), 'Navbar.ts must import SettingsModalTab from ./settings/types');
assert.ok(settingsTypesTs.includes("'copilot'"), 'SettingsModalTab must include copilot');
const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
assert.ok(/strictPort\s*:\s*true/.test(viteCfg), 'vite.config.ts must enforce strictPort: true');
console.log('  [OK] 4. Zero any in src/, SettingsModalTab union aligned, strictPort: true verified');

// 5. Zero hardcoded local dev paths across src/ and bridge/
const devPathHits: string[] = [];
for (const file of [...tsFiles, ...walkFiles(path.join(ROOT, 'bridge'), ['.py'])]) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (/desarrollos/i.test(line)) {
      devPathHits.push(`${path.relative(ROOT, file)}:${idx + 1}`);
    }
  });
}
assert.deepEqual(devPathHits, [], `Found hardcoded dev paths: ${devPathHits.join(', ')}`);
console.log('  [OK] 5. Zero hardcoded local dev paths in src/ and bridge/');

// 6. Root & dead artifacts cleanup
const rootLogs = fs.readdirSync(ROOT).filter((name) => name.endsWith('.log'));
assert.deepEqual(rootLogs, [], `Unexpected root .log files: ${rootLogs.join(', ')}`);
assert.equal(fs.existsSync(path.join(ROOT, '.tmp')), false, '.tmp directory must be removed');
assert.equal(fs.existsSync(path.join(ROOT, 'src', 'assets', 'typescript.svg')), false, 'typescript.svg must be removed');
assert.equal(fs.existsSync(path.join(ROOT, 'src', 'assets', 'vite.svg')), false, 'vite.svg must be removed');
assert.equal(navbarTs.includes('#nav-btn-process'), false, 'Dead selector #nav-btn-process must be removed');
for (const pyFile of bridgePyFiles) {
  const pySrc = fs.readFileSync(pyFile, 'utf8');
  assert.equal(pySrc.includes('replicate_proxy'), false, `Dead route /api/cloud/replicate_proxy must be removed in ${path.relative(ROOT, pyFile)}`);
  assert.equal(pySrc.includes('REPLICATE_PATH_RE'), false, `Unused REPLICATE_PATH_RE must be removed in ${path.relative(ROOT, pyFile)}`);
}
const routesLlmPy = fs.readFileSync(path.join(ROOT, 'bridge', 'routes_llm.py'), 'utf8');
assert.ok(routesLlmPy.includes("'/api/tags'") && routesLlmPy.includes("'/api/chat'"), 'Ollama local-llm proxy allowlist must remain intact in bridge/routes_llm.py');
console.log('  [OK] 6. Root cleanup, template SVGs, dead selector & dead bridge route verified');
console.log('=== ALL P2.2 HYGIENE & TOKEN CHECKS PASSED ===');
