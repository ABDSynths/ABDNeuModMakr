// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — P0 Remediation Regression Suite
// Guards P0.2+ fixes: Navbar HUD XSS escaping & blocking dialogs.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escHtml } from '../src/ui/escape.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

console.log('=== P0 Remediation Regression Suite ===');

// P0.2a: escHtml neutralizes stored XSS vectors in model names
assert.equal(
  escHtml('<img src=x onerror=alert(1)>'),
  '&lt;img src=x onerror=alert(1)&gt;',
  'escHtml must escape angle brackets in untrusted model names'
);
assert.equal(
  escHtml('A & "B" \'C\''),
  'A &amp; &quot;B&quot; &#39;C&#39;',
  'escHtml must escape ampersands and quotes'
);
console.log('  [OK] P0.2a escHtml neutralizes XSS vectors');

// P0.2b: Navbar centerSlot escapes initName and does not interpolate raw initName
const navbarSrc = readFileSync(path.join(REPO_ROOT, 'src/ui/Navbar.ts'), 'utf8');
assert.match(
  navbarSrc,
  /import\s+\{[^}]*\bescHtml\b[^}]*\}\s+from\s+['"]\.\/escape['"]/,
  'Navbar.ts must import escHtml from ./escape'
);
assert.ok(
  navbarSrc.includes('${escHtml(initName)}'),
  'Navbar.ts must escape initName inside centerSlot.innerHTML'
);
assert.ok(
  !navbarSrc.includes('${initName}'),
  'Navbar.ts must not contain raw unescaped ${initName} interpolation'
);
console.log('  [OK] P0.2b Navbar escapes initName in centerSlot');

// P0.2c: Zero blocking window.prompt/alert/confirm in src/**/*.ts and promptDialog in onDuplicateAxionik
const srcFiles = walkTsFiles(path.join(REPO_ROOT, 'src'));
assert.ok(srcFiles.length > 0, 'src directory must contain TypeScript sources');
for (const filePath of srcFiles) {
  const code = stripComments(readFileSync(filePath, 'utf8'));
  const match = code.match(/\bwindow\.(prompt|alert|confirm)\s*\(/);
  assert.equal(
    match,
    null,
    `Blocking browser dialog found in ${path.relative(REPO_ROOT, filePath)}: ${match?.[0] ?? ''}`
  );
}

const bankAxionikSrc = readFileSync(path.join(REPO_ROOT, 'src/app/bootstrap/wireBankAxionik.ts'), 'utf8');
const dupIdx = bankAxionikSrc.indexOf('onDuplicateAxionik:');
assert.ok(dupIdx !== -1, 'onDuplicateAxionik handler must exist in src/app/bootstrap/wireBankAxionik.ts');
assert.match(
  bankAxionikSrc.slice(dupIdx, dupIdx + 800),
  /await promptDialog\(/,
  'onDuplicateAxionik must use non-blocking await promptDialog(...)'
);
console.log('  [OK] P0.2c Zero blocking window.prompt/alert/confirm in src and promptDialog wired');

console.log('=== ALL P0 REMEDIATION CHECKS PASSED ===');
