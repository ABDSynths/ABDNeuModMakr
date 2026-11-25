import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function countLines(filePath: string): number {
  const raw = fs.readFileSync(filePath, 'utf8');
  return raw.split(/\r?\n/).length;
}

console.log('=== P2.3 Oleada 1A Modularity Suite (bridge/ + 09-ai-engine.css) ===');

// 1. All modular bridge/*.py files (except untouched dwop_decompress.py) stay strictly < 200 lines
const EXPECTED_BRIDGE_MODULES = [
  'auth.py',
  'axionik_io.py',
  'http_helpers.py',
  'fs_safety.py',
  'runtime_caps.py',
  'models_mgr.py',
  'native_dialog.py',
  'wav_smpl.py',
  'audio_enhance.py',
  'audio_stems.py',
  'audio_phonemes.py',
  'artwork_ops.py',
  'routes_get.py',
  'routes_fs_scan.py',
  'routes_llm.py',
  'routes_models.py',
  'routes_models_url.py',
  'routes_audio.py',
  'routes_fs_read.py',
  'routes_fs_write.py',
  'routes_fs_move.py',
  'routes_fs_clone.py',
  'server.py',
];

const bridgeDir = path.join(ROOT, 'bridge');
for (const modName of EXPECTED_BRIDGE_MODULES) {
  const full = path.join(bridgeDir, modName);
  assert.ok(fs.existsSync(full), `Expected bridge module bridge/${modName}`);
  const lines = countLines(full);
  assert.ok(lines < 200, `bridge/${modName} exceeds 200-line ceiling (${lines} lines)`);
}

// Verify bridge/server.py entrypoint invariants
const serverSrc = fs.readFileSync(path.join(bridgeDir, 'server.py'), 'utf8');
const idxDontWrite = serverSrc.indexOf('sys.dont_write_bytecode = True');
const idxAuthImport = serverSrc.indexOf('from auth import');
assert.ok(idxDontWrite >= 0, 'bridge/server.py must set sys.dont_write_bytecode = True');
assert.ok(idxAuthImport > idxDontWrite, 'sys.dont_write_bytecode = True must precede local module imports');
assert.ok(serverSrc.includes('MODEL_REGISTRY'), 'bridge/server.py must re-export MODEL_REGISTRY');
console.log('  [OK] 1. All 23 modular bridge/*.py files exist and are strictly < 200 lines');

// 2. Every GET and POST endpoint family remains wired across routes_*.py and server.py
const combinedBridgeRoutes = EXPECTED_BRIDGE_MODULES.filter(
  (n) => n === 'server.py' || n.startsWith('routes_')
)
  .map((n) => fs.readFileSync(path.join(bridgeDir, n), 'utf8'))
  .join('\n');

const REQUIRED_ENDPOINTS = [
  '/api/health',
  '/api/memory/status',
  '/api/models/workdir',
  '/api/models',
  '/api/models/progress',
  '/api/fs/browse_folder',
  '/api/fs/scan',
  '/api/fs/scan_axionik',
  '/api/fs/list_sublibraries',
  '/api/local-llm/proxy',
  '/api/models/download',
  '/api/models/delete',
  '/api/models/url',
  '/api/models/check_url',
  '/api/enhance',
  '/api/generate-artwork',
  '/api/decode-rx2',
  '/api/separate-stems',
  '/api/align-phonemes',
  '/api/memory/clear_cache',
  '/api/fs/read_axionik_model',
  '/api/fs/save_axionik_model',
  '/api/fs/create_sublibrary',
  '/api/fs/delete_sublibrary',
  '/api/fs/move_axionik_model',
  '/api/fs/reorder_sublibrary',
  '/api/fs/duplicate_axionik_model',
  '/api/fs/rename_axionik_model',
];
for (const ep of REQUIRED_ENDPOINTS) {
  assert.ok(combinedBridgeRoutes.includes(ep), `Missing route endpoint: ${ep}`);
}
console.log('  [OK] 2. All 28 Bridge endpoints remain wired across route modules');

// 3. src/styles/09-ai-engine.css and src/styles/ai-engine/*.css modules stay < 200 lines
const EXPECTED_CSS_PARTS = [
  'hud-pill.css',
  'modal-shell.css',
  'stage-matrix.css',
  'modal-tabs.css',
  'hw-cards-byok.css',
  'byok-inputs-bridge-tab.css',
  'bridge-models.css',
  'loading-process-ai.css',
];
const aiCssEntry = path.join(ROOT, 'src', 'styles', '09-ai-engine.css');
assert.ok(fs.existsSync(aiCssEntry), 'src/styles/09-ai-engine.css must exist');
assert.ok(countLines(aiCssEntry) < 200, 'src/styles/09-ai-engine.css must stay < 200 lines');
const aiCssText = fs.readFileSync(aiCssEntry, 'utf8');
for (const cssName of EXPECTED_CSS_PARTS) {
  const partPath = path.join(ROOT, 'src', 'styles', 'ai-engine', cssName);
  assert.ok(fs.existsSync(partPath), `Missing CSS module src/styles/ai-engine/${cssName}`);
  const lines = countLines(partPath);
  assert.ok(lines < 200, `src/styles/ai-engine/${cssName} exceeds 200 lines (${lines})`);
  assert.ok(
    aiCssText.includes(`'./ai-engine/${cssName}'`),
    `09-ai-engine.css must import ./ai-engine/${cssName}`
  );
}
console.log('  [OK] 3. 09-ai-engine.css + 8 src/styles/ai-engine/*.css parts strictly < 200 lines');

// 4. Python runtime import smoke check (skipped cleanly if python is unavailable in PATH)
let hasPython = false;
try {
  execFileSync('python', ['--version'], { stdio: 'ignore' });
  hasPython = true;
} catch {
  hasPython = false;
}
if (hasPython) {
  const pyCheck =
    "import sys; sys.path.insert(0, 'bridge'); import server; " +
    "assert sorted(server.MODEL_REGISTRY.keys()) == ['basicpitch', 'deepfilter', 'htdemucs', 'whispertiny']; " +
    "assert hasattr(server, 'BridgeRequestHandler')";
  execFileSync('python', ['-B', '-c', pyCheck], { cwd: ROOT, stdio: 'pipe' });
  console.log('  [OK] 4. Python runtime import of modular bridge/server.py verified');
} else {
  console.log('  [SKIP] 4. python not found in PATH — skipped runtime import smoke check');
}

console.log('=== ALL P2.3 OLEADA 1A MODULAR CHECKS PASSED ===');
