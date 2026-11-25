// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — P0.3 AxionikDB Real Model Load Verification
// Verifies Bridge read helper, CoreService.loadAxionikModel (E2E + Undo +
// fail-closed rollback), Python axionik_io allowlist, and UI contract.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseZipArchive } from '@abdsynths/shared/formats/neuron';
import { decodeBridgeFileEntry, readAxionikModel, type AxionikReadFileEntry } from '../src/core/bridge/bridgeAxionikRead.ts';
import type { BridgeCore } from '../src/core/bridge/bridgeTypes.ts';
import { synthesizeDemoWav } from '../src/core/dsp/WavDecoder.ts';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function makeBridgeCore(connected: boolean): BridgeCore {
  return {
    getUrl: () => 'http://127.0.0.1:7860',
    isConnected: () => connected,
    authHeaders: (base = {}) => ({ ...base, 'X-Bridge-Token': 'tok-p03' }),
  };
}

async function runCheck1BridgeRead(): Promise<void> {
  const b64 = decodeBridgeFileEntry({ path: '04_classic_enhanced\\MName', content_b64: Buffer.from('WarmPad', 'utf8').toString('base64') });
  assert.equal(b64.name, '04_classic_enhanced/MName');
  assert.equal(Buffer.from(b64.buffer).toString('utf8'), 'WarmPad');
  const txt = decodeBridgeFileEntry({ path: 'manifest.json', content: '{"slot":42}' });
  assert.equal(Buffer.from(txt.buffer).toString('utf8'), '{"slot":42}');
  assert.throws(() => decodeBridgeFileEntry({ path: '../evil.json', content: '{}' }), /Unsafe/);
  await assert.rejects(() => readAxionikModel(makeBridgeCore(false), 'AxionikDB', 'warm-pad'), /offline/);

  const prevFetch = globalThis.fetch;
  try {
    let seenUrl = '';
    let seenToken = '';
    let seenSub = '';
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenToken = (init?.headers as Record<string, string>)?.['X-Bridge-Token'] ?? '';
      seenSub = JSON.parse(String(init?.body ?? '{}')).sublibrary ?? '';
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', slug: 'warm-pad', sublibrary: 'Pads', folder: 'AxionikDB/Banks/Pads/warm-pad', files: [{ path: '04_classic_enhanced/MName', content_b64: btoa('WarmPad') }] }),
      } as Response;
    }) as typeof fetch;

    const okRes = await readAxionikModel(makeBridgeCore(true), 'AxionikDB', 'warm-pad', 'Pads');
    assert.equal(seenUrl, 'http://127.0.0.1:7860/api/fs/read_axionik_model');
    assert.equal(seenToken, 'tok-p03');
    assert.equal(seenSub, 'Pads');
    assert.equal(okRes.files.length, 1);

    globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => ({ error: 'Model folder not found: missing' }) }) as Response) as typeof fetch;
    await assert.rejects(() => readAxionikModel(makeBridgeCore(true), 'AxionikDB', 'missing'), /Model folder not found/);
  } finally {
    globalThis.fetch = prevFetch;
  }
  console.log('  [OK] P0.3.1 Bridge readAxionikModel & decodeBridgeFileEntry verified');
}

async function runCheck2PipelineLoadAndUndo(): Promise<void> {
  const core1 = new WebAudioPipeline();
  const core2 = new WebAudioPipeline();
  try {
    await core1.init();
    await core1.newSession('WarmPadSrc');
    await core1.importAudioFiles([{ name: 'warm_60.wav', buffer: synthesizeDemoWav('pad', 60, 44100, 0.25) }], 'samples');
    await core1.startProcess({
      modelName: 'WarmPad',
      expandedName: 'Warm Pad Extended',
      modelNumber: 42,
      parameterSet: 4,
      complexity: 6,
      targetFormat: 'dual',
      workingMode: 'extended',
      sublibrary: 'Pads',
    });

    const entries = parseZipArchive(core1.buildModelZipBytes(42)).map(
      (e): AxionikReadFileEntry => ({ path: e.path, content_b64: Buffer.from(e.data).toString('base64') })
    );

    await core2.init();
    await core2.newSession('BeforeLoad');
    const loaded = await core2.loadAxionikModel({
      libraryPath: 'AxionikDB',
      slug: 'warm-pad',
      sublibrary: 'Pads',
      reader: async () => ({ status: 'ok', slug: 'warm-pad', sublibrary: 'Pads', folder: 'AxionikDB/Banks/Pads/warm-pad', files: entries }),
    });

    assert.equal(loaded.session.axionikSlug, 'warm-pad');
    assert.equal(loaded.session.processConfig.sublibrary, 'Pads');
    assert.equal(loaded.session.processConfig.workingMode, 'extended');
    assert.equal(loaded.session.dirty, false);
    assert.ok(loaded.session.zones.length >= 1 && loaded.filesLoaded === entries.length);

    await core2.undo();
    assert.equal(core2.getSession()?.name, 'BeforeLoad');

    await assert.rejects(
      () => core2.loadAxionikModel({ libraryPath: 'AxionikDB', slug: 'empty', reader: async () => ({ status: 'ok', slug: 'empty', folder: 'x', files: [] }) }),
      /no readable files/
    );
    await assert.rejects(
      () => core2.loadAxionikModel({ libraryPath: 'AxionikDB', slug: 'broken', reader: async () => { throw new Error('disk read failure'); } }),
      /disk read failure/
    );
    assert.equal(core2.getSession()?.name, 'BeforeLoad');
    console.log('  [OK] P0.3.2 CoreService.loadAxionikModel E2E, Undo & fail-closed verified');
  } finally {
    core1.dispose();
    core2.dispose();
  }
}

function runCheck3PythonHelpers(): void {
  try {
    execFileSync('python', ['--version'], { stdio: 'ignore' });
  } catch {
    console.log('  [SKIP] P0.3.3 Python unavailable in PATH');
    return;
  }
  const py = [
    'import os, sys, tempfile',
    'sys.path.insert(0, "bridge")',
    'from axionik_io import find_axionik_model_dir, read_axionik_model_files',
    'from server import ALLOWED_MODEL_FILENAMES, ALLOWED_MODEL_EXTENSIONS, safe_join, is_safe_slug, is_safe_sublibrary, is_safe_rel_path',
    'with tempfile.TemporaryDirectory() as d:',
    '  m = os.path.join(d, "Banks", "Pads", "warm-pad")',
    '  os.makedirs(os.path.join(m, "04_classic_enhanced"), exist_ok=True)',
    '  open(os.path.join(m, "manifest.json"), "w", encoding="utf-8").write("{}")',
    '  open(os.path.join(m, "04_classic_enhanced", "MName"), "wb").write(b"WarmPad")',
    '  open(os.path.join(m, "bad.exe"), "wb").write(b"MZ")',
    '  found = find_axionik_model_dir(d, "warm-pad", "Pads", safe_join=safe_join, is_safe_slug=is_safe_slug, is_safe_sublibrary=is_safe_sublibrary)',
    '  assert found == os.path.realpath(m)',
    '  assert find_axionik_model_dir(d, "../escape", "Pads", safe_join=safe_join, is_safe_slug=is_safe_slug, is_safe_sublibrary=is_safe_sublibrary) is None',
    '  res = read_axionik_model_files(found, ALLOWED_MODEL_FILENAMES, ALLOWED_MODEL_EXTENSIONS, is_safe_rel_path)',
    '  paths = [f["path"] for f in res["files"]]',
    '  assert "manifest.json" in paths and "04_classic_enhanced/MName" in paths and "bad.exe" not in paths',
    'print("PY_AXIONIK_IO_OK")',
  ].join('\n');
  const out = execFileSync('python', ['-B', '-c', py], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.ok(out.includes('PY_AXIONIK_IO_OK'), `Unexpected Python output: ${out}`);
  console.log('  [OK] P0.3.3 bridge/axionik_io.py allowlist & path safety verified');
}

function runCheck4UiContract(): void {
  const bankAxionikSrc = readFileSync(path.join(REPO_ROOT, 'src/app/bootstrap/wireBankAxionik.ts'), 'utf8');
  const idx = bankAxionikSrc.indexOf('onPickAxionik:');
  assert.ok(idx !== -1, 'onPickAxionik must exist in src/app/bootstrap/wireBankAxionik.ts');
  const slice = bankAxionikSrc.slice(idx, idx + 2200);
  assert.match(slice, /withLoading\(/);
  assert.match(slice, /ctx\.core\.loadAxionikModel\(/);
  assert.ok(!slice.includes('scanLocalFiles('));
  console.log('  [OK] P0.3.4 src/app/bootstrap/wireBankAxionik.ts onPickAxionik real load contract verified');
}

console.log('=== P0.3 AxionikDB Model Load Suite ===');
await runCheck1BridgeRead();
await runCheck2PipelineLoadAndUndo();
runCheck3PythonHelpers();
runCheck4UiContract();
console.log('=== ALL P0.3 AXIONIK LOAD CHECKS PASSED ===');
