import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

const LOCAL_PATH_RE = new RegExp(
  '(?:[a-zA-Z]:[\\\\\\\\/](?:Users|desar' + 'rollos|Documents)|/Users/[a-zA-Z0-9._-]+/|/home/[a-zA-Z0-9._-]+/)',
  'i',
);

// 1. Zero local machine paths in src/, index.html, and dist/ (if built)
for (const file of [path.join(root, 'index.html'), ...walk(path.join(root, 'src'), ['.ts', '.css'])]) {
  const content = readFileSync(file, 'utf8');
  assert.equal(LOCAL_PATH_RE.test(content), false, `Local machine path found in ${path.relative(root, file)}`);
}
if (existsSync(path.join(root, 'dist', 'index.html'))) {
  for (const file of walk(path.join(root, 'dist'), ['.html', '.js', '.css'])) {
    const content = readFileSync(file, 'utf8');
    assert.equal(LOCAL_PATH_RE.test(content), false, `Local machine path found in ${path.relative(root, file)}`);
  }
}
console.log('[PASS] 1. Zero local machine paths in src/, index.html, and dist/');

// 2. CSP & asset contract: vercel.json, index.html, public/manifest.webmanifest, CSS @import/url()
const vercelRaw = readFileSync(path.join(root, 'vercel.json'), 'utf8');
assert.ok(vercelRaw.includes("default-src 'self'"), 'vercel.json must enforce default-src self');
assert.ok(vercelRaw.includes("font-src 'self' data:"), 'vercel.json must enforce font-src self data:');

const indexHtml = readFileSync(path.join(root, 'index.html'), 'utf8');
const refRe = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
let m: RegExpExecArray | null;
while ((m = refRe.exec(indexHtml)) !== null) {
  const ref = m[1].split('?')[0].split('#')[0].trim();
  if (!ref || /^(?:data:|blob:|mailto:|#|javascript:)/i.test(ref)) continue;
  assert.equal(/^https?:\/\//i.test(ref), false, `External ref in index.html blocked by CSP: ${ref}`);
  const rel = ref.replace(/^\/+/, '');
  assert.ok(
    existsSync(path.join(root, rel)) || existsSync(path.join(root, 'public', rel)),
    `Missing asset referenced in index.html: ${ref}`,
  );
}

const manifestPath = path.join(root, 'public', 'manifest.webmanifest');
assert.ok(existsSync(manifestPath), 'public/manifest.webmanifest must exist');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { icons?: Array<{ src?: string }> };
for (const icon of manifest.icons ?? []) {
  if (!icon.src) continue;
  const rel = icon.src.replace(/^\/+/, '');
  assert.ok(existsSync(path.join(root, 'public', rel)), `Missing manifest icon: ${icon.src}`);
}

for (const cssFile of walk(path.join(root, 'src', 'styles'), ['.css'])) {
  const css = readFileSync(cssFile, 'utf8');
  const importRe = /@import\s+(?:url\()?["']([^"']+)["']\)?/gi;
  while ((m = importRe.exec(css)) !== null) {
    assert.equal(/^https?:\/\//i.test(m[1]), false, `External @import in ${path.basename(cssFile)}: ${m[1]}`);
  }
}
console.log('[PASS] 2. index.html, manifest.webmanifest & CSS assets are CSP-clean and resolved');

// 3. Asset basename uniqueness across src/assets, public, and vendor/@abdsynths/shared/Assets
const assetRoots = [
  path.join(root, 'src', 'assets'),
  path.join(root, 'public'),
  path.join(root, 'vendor', '@abdsynths', 'shared', 'Assets'),
];
const seenAssets = new Map<string, string>();
for (const dir of assetRoots) {
  for (const file of walk(dir, ['.svg', '.png', '.webp', '.woff2', '.wasm'])) {
    const relFromAssetRoot = path.relative(dir, file).replace(/\\/g, '/');
    const prev = seenAssets.get(relFromAssetRoot);
    assert.equal(prev, undefined, `Asset path collision: ${relFromAssetRoot} (${prev} vs ${file})`);
    seenAssets.set(relFromAssetRoot, file);
  }
}
console.log('[PASS] 3. Zero asset relative-path collisions across src/assets, public, and vendor Assets');

// 4. P3.1 & P3.2 regressions: canonical z-index, container query, BankDrawer consolidation, 401 handler
const baseCss = readFileSync(path.join(root, 'src', 'styles', '00-base.css'), 'utf8');
for (const token of ['--z-sticky: 20;', '--z-drawer: 90;', '--z-modal: 200;', '--z-confirm: 600;', '--z-toast: 900;']) {
  assert.ok(baseCss.includes(token), `Missing canonical token ${token} in 00-base.css`);
}
for (const cssFile of walk(path.join(root, 'src', 'styles'), ['.css'])) {
  const css = readFileSync(cssFile, 'utf8');
  assert.equal(/99999|100050\s*!important/.test(css), false, `Legacy magic z-index in ${path.basename(cssFile)}`);
}
const shellCss = readFileSync(path.join(root, 'src', 'styles', '01-layout-shell.css'), 'utf8');
assert.ok(shellCss.includes('@container workspace'), '01-layout-shell.css must use @container workspace');

assert.equal(existsSync(path.join(root, 'src', 'ui', 'NeuronDbModal.ts')), false, 'NeuronDbModal.ts must remain deleted');
for (const rel of [
  'src/ui/bank/libraryPickerAdapter.ts',
  'src/ui/navbar/coveragePopover.ts',
  'src/ui/BankDrawer.ts',
  'scripts/check-dist-assets.mjs',
]) {
  const lines = readFileSync(path.join(root, rel), 'utf8').split(/\r?\n/).length;
  assert.ok(lines < 200, `${rel} must be < 200 lines (got ${lines})`);
}

const navbarTs = readFileSync(path.join(root, 'src', 'ui', 'Navbar.ts'), 'utf8');
const hudRendererTs = readFileSync(path.join(root, 'src', 'ui', 'navbar', 'hudRenderer.ts'), 'utf8');
assert.ok(navbarTs.includes('id="hud-coverage-popover"'), 'Navbar must render #hud-coverage-popover');
assert.ok(hudRendererTs.includes('id="nav-btn-prefs"'), 'hudRenderer must render #nav-btn-prefs');

for (const rel of [
  'src/core/bridge/bridgeLibrary.ts',
  'src/core/bridge/bridgeAudio.ts',
  'src/core/bridge/bridgeModels.ts',
  'src/core/bridge/bridgeAxionikRead.ts',
]) {
  const code = readFileSync(path.join(root, rel), 'utf8');
  assert.ok(code.includes('notifyUnauthorized'), `${rel} must propagate 401 via core.notifyUnauthorized`);
}
console.log('[PASS] 4. P3.1/P3.2 ergonomics, consolidation & 401 bridge contract verified');
console.log('=== ALL PORTABILITY CONTRACT TESTS PASSED ===');
