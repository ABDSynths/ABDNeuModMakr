#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Portability & Dist Assets Gate (PORT-5)
//
// Verifica antes/después del build que:
//   1. No haya rutas de máquina local en src/, index.html ni dist/
//   2. Todos los assets referenciados en index.html, manifest.webmanifest
//      y CSS existan realmente (sin 404 ni @import externos contra CSP)
//   3. Si dist/ existe, valida el bundle emitido completo
// ─────────────────────────────────────────────────────────

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL_PATH_RE = new RegExp(
  '(?:[a-zA-Z]:[\\\\\\\\/](?:Users|desar' + 'rollos|Documents)|/Users/[a-zA-Z0-9._-]+/|/home/[a-zA-Z0-9._-]+/)',
  'i',
);
const REMOTE_URL_RE = /^https?:\/\//i;
const SKIP_SCHEMES = /^(?:data:|blob:|mailto:|#|javascript:)/i;

let errors = 0;
function fail(msg) {
  errors++;
  console.error(`[check-dist-assets] FAIL: ${msg}`);
}

function walk(dir, exts) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

function checkLocalRef(ref, baseDirs, ownerLabel) {
  const clean = ref.split('?')[0].split('#')[0].trim();
  if (!clean || SKIP_SCHEMES.test(clean)) return;
  if (REMOTE_URL_RE.test(clean)) {
    fail(`${ownerLabel} references external URL blocked by strict CSP: ${clean}`);
    return;
  }
  const rel = clean.replace(/^\/+/, '');
  const found = baseDirs.some((dir) => existsSync(path.join(dir, rel)));
  if (!found) fail(`${ownerLabel} missing asset: ${clean}`);
}

function scanHtmlRefs(html, baseDirs, label) {
  const attrRe = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = attrRe.exec(html)) !== null) {
    checkLocalRef(m[1], baseDirs, label);
  }
}

function scanCssRefs(css, cssDir, fallbackDirs, label) {
  const importRe = /@import\s+(?:url\()?["']([^"']+)["']\)?/gi;
  let m;
  while ((m = importRe.exec(css)) !== null) {
    checkLocalRef(m[1], [cssDir, ...fallbackDirs], `${label} (@import)`);
  }
  const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
  while ((m = urlRe.exec(css)) !== null) {
    checkLocalRef(m[1], [cssDir, ...fallbackDirs], `${label} (url)`);
  }
}

function checkNoLocalPaths(files, label) {
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (LOCAL_PATH_RE.test(text)) {
      fail(`${label} contains local machine path: ${path.relative(root, file).replace(/\\/g, '/')}`);
    }
  }
}

// 1. Source & static public contract
const srcFiles = walk(path.join(root, 'src'), ['.ts', '.css']);
checkNoLocalPaths([path.join(root, 'index.html'), ...srcFiles], 'source');

const indexHtml = readFileSync(path.join(root, 'index.html'), 'utf8');
scanHtmlRefs(indexHtml, [root, path.join(root, 'public')], 'index.html');

const manifestPath = path.join(root, 'public', 'manifest.webmanifest');
if (!existsSync(manifestPath)) {
  fail('public/manifest.webmanifest is missing');
} else {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const icon of manifest.icons ?? []) {
    if (icon.src) checkLocalRef(icon.src, [path.join(root, 'public')], 'public/manifest.webmanifest');
  }
}

for (const cssFile of walk(path.join(root, 'src', 'styles'), ['.css'])) {
  scanCssRefs(
    readFileSync(cssFile, 'utf8'),
    path.dirname(cssFile),
    [root, path.join(root, 'public')],
    path.relative(root, cssFile).replace(/\\/g, '/'),
  );
}

// 2. Built dist/ verification when present
const distDir = path.join(root, 'dist');
const distIndex = path.join(distDir, 'index.html');
if (existsSync(distIndex)) {
  const distHtml = readFileSync(distIndex, 'utf8');
  scanHtmlRefs(distHtml, [distDir], 'dist/index.html');

  const distManifestPath = path.join(distDir, 'manifest.webmanifest');
  if (!existsSync(distManifestPath)) {
    fail('dist/manifest.webmanifest is missing');
  } else {
    const dm = JSON.parse(readFileSync(distManifestPath, 'utf8'));
    for (const icon of dm.icons ?? []) {
      if (icon.src) checkLocalRef(icon.src, [distDir], 'dist/manifest.webmanifest');
    }
  }

  for (const cssFile of walk(distDir, ['.css'])) {
    scanCssRefs(
      readFileSync(cssFile, 'utf8'),
      path.dirname(cssFile),
      [distDir],
      path.relative(root, cssFile).replace(/\\/g, '/'),
    );
  }
  checkNoLocalPaths(walk(distDir, ['.html', '.js', '.css']), 'dist');
}

if (errors > 0) {
  console.error(`[check-dist-assets] ${errors} portability/asset error(s) found.`);
  process.exit(1);
}

const distNote = existsSync(distIndex) ? ' + dist/ verified' : ' (dist/ not built yet; pre-build verified)';
console.log(`[check-dist-assets] OK: zero local paths, zero missing assets, CSP-clean${distNote}.`);
