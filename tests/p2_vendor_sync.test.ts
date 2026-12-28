// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — vendored @abdsynths package drift guard
//
// The `vendor/` copy is not generated at build time. It fell behind twice
// (abdStructuredRompler.ts, engineBrowserTypes.ts, rawSamplerParsers.ts) and
// the lag only surfaced later as a broken `tsc`, so this suite fails on the
// first file that differs instead of waiting for a consumer to break.
//
// Scope: every item that scripts/vendorSync.js copies. The three files the
// sync rewrites (shared package.json, midi-keyb package.json and
// Components/index.js) are compared against the same rewrite.
// Extra files in vendor/ are allowed (local assets, legacy C++ sources).
// Skips when the sibling repo is absent (pristine export, Vercel, CI).
// ─────────────────────────────────────────────────────────
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHARED = path.resolve(process.env.ABD_SHARED_DIR || path.join(ROOT, '..', 'ABDShared'));
const VENDOR = path.join(ROOT, 'vendor', '@abdsynths');
const MIDI_KEYB = existsSync(path.join(SHARED, 'Packages', 'MidiKeyboard'))
  ? path.join(SHARED, 'Packages', 'MidiKeyboard')
  : path.join(SHARED, 'Code', 'MidiKeyboard');

// Mirrors the copy list in scripts/vendorSync.js (Packages/ in ABDShared -> Code/ in vendor/).
const SHARED_ITEMS = [
  'Components',
  'Contracts',
  'Utils',
  'package.json',
  'Assets/styles',
  'Assets/themes',
  'Assets/icons',
  'Assets/fonts',
  'Assets/backgrounds', 'Assets/junio', 'Assets/ms2000', 'Assets/vumeter',
  'Packages/NeuronFormats',
  'Packages/SamplerFormats',
  'Packages/visualizers',
  'Packages/AiCore',
  'Packages/BankManager',
  'Packages/DiagnosticProbe/WebUI',
  'Packages/DspCore/NeuronAnalysis',
  'Packages/DspCore/TakeDsp',
  'Packages/DspCore/SlicerLoops',
  'Packages/DspCore/AcousticIntelligence',
];
const KEYB_ITEMS = ['src', 'package.json'];

// vendorSync removes these two basename collisions on purpose.
const SYNC_DELETED = new Set([
  'shared/Assets/fonts/SevenSegment.ttf',
  'shared/Assets/assets/models/roland-d550.webp',
]);

const SKIP_DIRS = new Set(['node_modules', '.git', 'tests', '__pycache__']);
const SKIP_SUFFIXES = ['.pyc', '.pyo', '.test.js', '.test.ts', '.spec.js', '.spec.ts'];

function isSynced(name: string): boolean {
  return !SKIP_DIRS.has(name) && !SKIP_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

/** Collects one item (file or folder) into `out` under `rel`. */
function walk(root: string, rel: string, out: Map<string, string>): void {
  const full = path.join(root, rel);
  if (!existsSync(full)) return;
  if (statSync(full).isFile()) {
    out.set(rel, full);
    return;
  }
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (!isSynced(entry.name)) continue;
    walk(root, `${rel}/${entry.name}`, out);
  }
}

function collect(root: string, items: string[], prefix: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const item of items) walk(root, item, out);
  return new Map([...out].map(([rel, file]) => [`${prefix}${rel}`, file]));
}

/** The three files vendorSync rewrites instead of copying verbatim. */
function rewritten(rel: string, bytes: Buffer): Buffer {
  if (rel === 'shared/package.json') {
    const pkg = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>;
    delete pkg.dependencies;
    delete pkg.devDependencies;
    delete pkg.scripts;
    return Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`.replaceAll('"./Packages/', '"./Code/'), 'utf8');
  }
  if (rel === 'midi-keyb/package.json') {
    const pkg = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>;
    pkg.dependencies = { '@abdsynths/shared': 'file:../shared' };
    delete pkg.devDependencies;
    delete pkg.scripts;
    return Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }
  if (rel === 'shared/Components/index.js') {
    const text = bytes.toString('utf8').replace("from '../utils/index.js'", "from '../Utils/index.js'");
    return Buffer.from(text, 'utf8');
  }
  return bytes;
}

function list(files: string[]): string {
  const shown = files.slice(0, 20).map((file) => `  - ${file}`).join('\n');
  const rest = files.length > 20 ? `\n  ... and ${files.length - 20} more` : '';
  return `${shown}${rest}`;
}

console.log('=== P2.1.8 vendored @abdsynths package drift guard ===');

if (!existsSync(path.join(SHARED, 'Contracts')) || !existsSync(path.join(MIDI_KEYB, 'src'))) {
  console.log(`[SKIP] Sibling repo not found: ${SHARED}`);
  console.log('       Run `npm run vendor:sync` on a full checkout to refresh vendor/.');
} else {
  const expected = new Map([
    ...[...collect(SHARED, SHARED_ITEMS, 'shared/')].map(([rel, fp]) => [
      rel.replace(/^shared\/Packages\//, 'shared/Code/'),
      fp,
    ]),
    ...collect(MIDI_KEYB, KEYB_ITEMS, 'midi-keyb/'),
  ]);
  const vendorItems = SHARED_ITEMS.map((item) => item.replace(/^Packages\//, 'Code/'));
  const vendored = new Map([
    ...collect(path.join(VENDOR, 'shared'), vendorItems, 'shared/'),
    ...collect(path.join(VENDOR, 'midi-keyb'), KEYB_ITEMS, 'midi-keyb/'),
  ]);

  const missing: string[] = [];
  const stale: string[] = [];
  for (const [rel, sourceFile] of expected) {
    if (SYNC_DELETED.has(rel)) continue;
    const vendorFile = vendored.get(rel);
    if (!vendorFile) missing.push(rel);
    else if (!rewritten(rel, readFileSync(sourceFile)).equals(readFileSync(vendorFile))) stale.push(rel);
  }
  const extra = [...vendored.keys()].filter((rel) => !expected.has(rel));

  const problems: string[] = [];
  if (missing.length) problems.push(`${missing.length} missing in vendor/:\n${list(missing)}`);
  if (stale.length) problems.push(`${stale.length} stale in vendor/:\n${list(stale)}`);

  assert.deepEqual(
    problems,
    [],
    'vendor/@abdsynths does not match ABDShared.\n' +
      `${problems.join('\n')}\n` +
      `Fix: copy the listed files from ${SHARED} into vendor/ (same paths).`
  );

  console.log(
    `  [OK] P2.1.8 ${expected.size} vendored files match ABDShared` +
      ` (${extra.length} vendor-only file(s) allowed)`
  );
  if (extra.length) console.log(`  [INFO] vendor-only:\n${list(extra)}`);
}
console.log('=== P2.1.8 VENDOR DRIFT GUARD DONE ===');
