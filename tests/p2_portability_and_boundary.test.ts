import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__pycache__' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function findPython(): { cmd: string; prefixArgs: string[] } | null {
  for (const [cmd, args] of [['python', []], ['py', ['-3']]] as const) {
    try {
      execFileSync(cmd, [...args, '--version'], { stdio: 'ignore' });
      return { cmd, prefixArgs: [...args] };
    } catch {
      // Ignore missing binary or Microsoft Store alias stub
    }
  }
  return null;
}

function norm(p: string): string {
  const fwd = p.trim().replace(/\\/g, '/');
  return process.platform === 'win32' ? fwd.toLowerCase() : fwd;
}

function runPy(py: { cmd: string; prefixArgs: string[] }, script: string, env: Record<string, string | undefined>): string[] {
  return execFileSync(py.cmd, [...py.prefixArgs, '-B', '-c', script], { cwd: ROOT, env, encoding: 'utf8' })
    .trim()
    .split(/\r?\n/)
    .map(norm);
}

console.log('=== P2.4 Portability & P2.3 CoreService Boundary Suite ===');

// 1. Bridge P2.4 static + Python runtime portability & ABD_DEV_SHARED=1 checks
const authPy = fs.readFileSync(path.join(ROOT, 'bridge', 'auth.py'), 'utf8');
const modelsMgrPy = fs.readFileSync(path.join(ROOT, 'bridge', 'models_mgr.py'), 'utf8');
const serverPy = fs.readFileSync(path.join(ROOT, 'bridge', 'server.py'), 'utf8');
assert.equal(/os\.path\.join\(BASE_DIR,\s*'\.bridge_token'\)[\s\S]{0,80}open\([^)]*'w'/.test(authPy), false);
assert.equal(/os\.path\.join\(CHECKPOINTS_DIR,\s*'models_config\.json'\)/.test(modelsMgrPy), false);
assert.ok(authPy.includes('ABD_DEV_SHARED') && serverPy.includes('BRIDGE_TOKEN_FILE'));

const py = findPython();
if (py) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nmm-p24-'));
  try {
    const cleanDataDir = path.join(tmpRoot, 'userdata');
    const baseEnv: Record<string, string | undefined> = { ...process.env };
    delete baseEnv['ABD_BRIDGE_TOKEN'];
    delete baseEnv['ABD_DEV_SHARED'];

    const script =
      "import os, sys; sys.path.insert(0, 'bridge'); " +
      'import auth, models_mgr, abd_model_store; ' +
      'print(os.path.realpath(auth.USER_DATA_DIR)); ' +
      'print(os.path.realpath(auth.BRIDGE_TOKEN_FILE)); ' +
      'print(os.path.realpath(models_mgr.MODELS_CONFIG_FILE)); ' +
      'print(os.path.realpath(abd_model_store.__file__))';

    const out = runPy(py, script, { ...baseEnv, ABD_NEUMODMAKR_DATA_DIR: cleanDataDir });
    const expectedDir = norm(fs.realpathSync(cleanDataDir));
    assert.equal(out[0], expectedDir, 'auth.USER_DATA_DIR must match writable data dir');
    assert.ok(out[1] === `${expectedDir}/.bridge_token`);
    assert.ok(out[2] === `${expectedDir}/models_config.json`);
    assert.ok(out[3].includes('vendor/@abdsynths/shared/code/aicore/abd_model_store.py') || out[3].includes('vendor/@abdsynths/shared/Code/AiCore/abd_model_store.py'));

    // Read-only / non-directory fallback test
    const blockerFile = path.join(tmpRoot, 'blocker.txt');
    const fallbackTmp = path.join(tmpRoot, 'fallback_tmp');
    fs.writeFileSync(blockerFile, 'ro', 'utf8');
    fs.mkdirSync(fallbackTmp, { recursive: true });
    const fbOut = runPy(py, script, {
      ...baseEnv,
      ABD_NEUMODMAKR_DATA_DIR: blockerFile,
      APPDATA: blockerFile,
      XDG_CONFIG_HOME: blockerFile,
      HOME: blockerFile,
      USERPROFILE: blockerFile,
      TEMP: fallbackTmp,
      TMP: fallbackTmp,
      TMPDIR: fallbackTmp,
    });
    const expectedFallback = norm(fs.realpathSync(fallbackTmp));
    assert.ok(fbOut[0].startsWith(`${expectedFallback}/`), 'Must fall back to writable temp dir when primary dirs fail');

    const siblingAiCore = path.resolve(ROOT, '..', 'ABDShared', 'Packages', 'AiCore', 'abd_model_store.py');
    if (fs.existsSync(siblingAiCore)) {
      const devOut = runPy(py, script, { ...baseEnv, ABD_NEUMODMAKR_DATA_DIR: cleanDataDir, ABD_DEV_SHARED: '1' });
      assert.ok(
        devOut[3].includes('/abdshared/packages/aicore/abd_model_store.py')
          || devOut[3].includes('/ABDShared/Packages/AiCore/abd_model_store.py')
          || devOut[3].includes('/abdshared/code/aicore/abd_model_store.py'),
      );
    }
    console.log('  [OK] 1. Bridge user-data dir, fallback & ABD_DEV_SHARED=1 runtime verified');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
} else {
  console.log('  [SKIP] 1. python not available in PATH — static Bridge P2.4 checks passed');
}

// 2. Launchers hardening (start.bat & bridge/run_bridge.bat)
const startBat = fs.readFileSync(path.join(ROOT, 'start.bat'), 'utf8');
const bridgeBat = fs.readFileSync(path.join(ROOT, 'bridge', 'run_bridge.bat'), 'utf8');
for (const [label, src] of [['start.bat', startBat], ['bridge/run_bridge.bat', bridgeBat]] as const) {
  assert.ok(src.includes('python --version') && src.includes('py -3 --version'), `${label} must verify python / py -3`);
  assert.equal(/\bwhere\s+python\b/i.test(src), false, `${label} must not use where python`);
}
assert.equal(/npx\s+-y\s+vite/i.test(startBat), false, 'start.bat must not call npx -y vite');
assert.ok(startBat.includes('vite.cmd') && startBat.includes('TcpClient') && startBat.includes('Start-Process'));
console.log('  [OK] 2. Launchers hardened (Python stub check, node_modules check, port wait)');

// 3. Asset collisions & orphan cleanup
assert.equal(fs.existsSync(path.join(ROOT, 'public', 'icons.svg')), false, 'Orphan public/icons.svg must be deleted');
assert.equal(fs.existsSync(path.join(ROOT, 'src', 'assets', 'backgrounds', 'bg_neutral.webp')), false, 'Duplicate bg_neutral.webp must be deleted');
assert.equal(fs.existsSync(path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets', 'fonts', 'SevenSegment.ttf')), false, 'Duplicate fonts/SevenSegment.ttf must be deleted');
assert.ok(fs.existsSync(path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets', 'backgrounds', 'bg_neutral.webp')));
assert.ok(fs.existsSync(path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets', 'junio', 'SevenSegment.ttf')));
assert.ok(fs.readFileSync(path.join(ROOT, 'src', 'styles', '00-base.css'), 'utf8').includes('vendor/@abdsynths/shared/Assets/backgrounds/bg_neutral.webp'));
assert.ok(fs.readFileSync(path.join(ROOT, 'scripts', 'vendorSync.js'), 'utf8').includes('SevenSegment.ttf'));

const assetExts = ['.webp', '.png', '.jpg', '.jpeg', '.svg', '.ttf', '.otf', '.woff', '.woff2', '.ico', '.wasm'] as const;
const assetFiles = [
  ...walkFiles(path.join(ROOT, 'src', 'assets'), assetExts),
  ...walkFiles(path.join(ROOT, 'public'), assetExts),
  ...walkFiles(path.join(ROOT, 'vendor', '@abdsynths', 'shared', 'Assets'), assetExts),
];
const seenNames = new Map<string, string>();
const collisions: string[] = [];
for (const file of assetFiles) {
  const base = path.basename(file);
  const prev = seenNames.get(base);
  if (prev) collisions.push(`${base}: ${prev} vs ${path.relative(ROOT, file)}`);
  else seenNames.set(base, path.relative(ROOT, file));
}
assert.deepEqual(collisions, [], `Asset basename collisions remain:\n${collisions.join('\n')}`);
console.log('  [OK] 3. Zero asset basename collisions & public/icons.svg removed');

// 4. index.html anti-FOUC base background & CSP compliance
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(indexHtml.includes('background-color: var(--color-bg-base,') && indexHtml.includes('prefers-color-scheme: dark'));
assert.equal(/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(indexHtml), false, 'index.html must not contain inline scripts blocked by CSP');
console.log('  [OK] 4. index.html anti-FOUC background & CSP compliance verified');

// 5. CoreService boundary enforcement & <200-line ceiling on touched system files
const core = new WebAudioPipeline();
assert.equal(typeof core.media.decodeWav, 'function');
assert.equal(typeof core.slicer.sliceAudioBuffer, 'function');
assert.equal(typeof core.loopTools.findSmartAutoLoop, 'function');
assert.equal(typeof core.importers.parseUniversalSamplerCapped, 'function');
assert.equal(typeof core.synthesizeNeutralLabResynatorV2, 'function');
core.dispose();

const FORBIDDEN_UI_MODULES = ['ResynatorV2Wasm', 'WavDecoder', 'DwopDecompressor', 'SliceFileParser', 'AudioSlicerEngine', 'LoopEditorTools', 'KontaktParser', 'ZipArchive', 'rawSamplerParsers', 'neuronBankImporter', 'importPreflight', 'presetPropagation'];
const uiBoundaryViolations: string[] = [];
for (const file of walkFiles(path.join(ROOT, 'src', 'ui'), ['.ts'])) {
  const stripped = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rx = /^\s*import\s+(?!type\b)[\s\S]*?\sfrom\s+['"]([^'"]+)['"]/gm;
  for (const m of stripped.matchAll(rx)) {
    if (FORBIDDEN_UI_MODULES.some((mod) => m[1].includes(mod))) {
      uiBoundaryViolations.push(`${path.relative(ROOT, file)} -> ${m[1]}`);
    }
  }
}
assert.deepEqual(uiBoundaryViolations, [], `Direct UI imports bypassing CoreService:\n${uiBoundaryViolations.join('\n')}`);
assert.equal(fs.readFileSync(path.join(ROOT, 'src', 'app', 'bootstrap', 'wireMusicianWizard.ts'), 'utf8').includes('WavDecoder'), false);

for (const rel of ['bridge/auth.py', 'bridge/models_mgr.py', 'bridge/server.py', 'src/core/pipeline/resynatorLabOps.ts', 'src/core/pipeline/coreBoundaryFacades.ts', 'tests/run_all.ts', 'tests/p2_portability_and_boundary.test.ts']) {
  const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).length;
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
}
console.log('  [OK] 5. CoreService boundary across src/ui/** and <200-line limits verified');
console.log('=== ALL P2.4 PORTABILITY & P2.3 CORESERVICE BOUNDARY CHECKS PASSED ===');
