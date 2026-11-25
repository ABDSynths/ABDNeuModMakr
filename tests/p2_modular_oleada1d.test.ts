import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AudioPreviewService,
  getSharedAudioContext,
  mirrorLoopRangeForReverse,
  peekSharedAudioContextSampleRate,
} from '../src/core/audioPreview.ts';
import { BankDrawer, getPresetCategoryInfo } from '../src/ui/BankDrawer.ts';
import { buildAxionikToolbarHtml } from '../src/ui/bank/axionikActions.ts';
import { buildBankChipItems } from '../src/ui/bank/bankChipsController.ts';
import { createInitialBankDrawerState } from '../src/ui/bank/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function countLines(filePath: string): number {
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;
}

console.log('=== P2.3 Oleada 1D Modularity Suite (audioPreview + BankDrawer) ===');

const EXPECTED_OLEADA1D_FILES = [
  'src/core/audioPreview.ts',
  'src/core/audio/previewLoopAudition.ts',
  'src/core/audio/previewLoopBuffer.ts',
  'src/core/audio/previewPolyBuffer.ts',
  'src/core/audio/previewPolyLifecycle.ts',
  'src/core/audio/previewPolyNoteOn.ts',
  'src/core/audio/previewSignalChain.ts',
  'src/core/audio/previewSimpleAudition.ts',
  'src/core/audio/previewStopAndSpectrum.ts',
  'src/core/audio/previewTypes.ts',
  'src/core/audio/previewZoneCompare.ts',
  'src/ui/BankDrawer.ts',
  'src/ui/bank/axionikActions.ts',
  'src/ui/bank/bankChipsController.ts',
  'src/ui/bank/bankShellLifecycle.ts',
  'src/ui/bank/renderAxionikTab.ts',
  'src/ui/bank/renderLibraryTab.ts',
  'src/ui/bank/renderModelsTab.ts',
  'src/ui/bank/renderPresetsTab.ts',
  'src/ui/bank/types.ts',
];

const anyRegex = /(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/;
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const paramPropRegex = /constructor\s*\([^)]*\b(public|private|protected|readonly)\s+\w+/;

for (const rel of EXPECTED_OLEADA1D_FILES) {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Missing modular Oleada 1D file: ${rel}`);
  const lines = countLines(full);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);

  const raw = fs.readFileSync(full, 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.equal(anyRegex.test(code), false, `Explicit any found in ${rel}`);
  assert.equal(paramPropRegex.test(code), false, `TS param property found in ${rel}`);
  assert.equal(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem|clear)\b/.test(code), false, `Direct storage access in ${rel}`);
  assert.equal(/\bwindow\.(prompt|alert|confirm)\s*\(/.test(code), false, `Blocking window dialog in ${rel}`);
  assert.equal(glyphRegex.test(raw), false, `Emoji/glyph found in ${rel}`);
  assert.equal(new RegExp(['des', 'arrollos'].join(''), 'i').test(raw), false, `Hardcoded dev path in ${rel}`);

  if (rel !== 'src/core/audioPreview.ts') {
    assert.equal(/\bnew\s+AudioContext\s*\(/.test(code), false, `Duplicate AudioContext instantiation in ${rel}`);
  }
}
console.log(`  [OK] 1. ${EXPECTED_OLEADA1D_FILES.length} audioPreview & BankDrawer modules verified (< 200 lines, strict hygiene)`);

assert.equal(getSharedAudioContext(), null);
assert.equal(peekSharedAudioContextSampleRate(48000), 48000);
assert.deepEqual(mirrorLoopRangeForReverse(10, 40, 100), { loopStart: 60, loopEnd: 90 });

const preview = new AudioPreviewService({
  getZone: () => undefined,
  getFirstZone: () => undefined,
  getSampleBuffer: () => undefined,
  setSampleBuffer: () => {},
  getResynthMono: () => undefined,
  ensureSpectrum: () => {},
});
assert.equal(preview.getRealtimeSpectrum().isPlaying, false);
assert.equal(preview.getActivePolyVoiceCount(), 0);
assert.equal(preview.getAudioSampleRate(), 44100);
preview.disposeAudio();

assert.equal(typeof BankDrawer, 'function');
const padsInfo = getPresetCategoryInfo('Pads');
assert.ok(padsInfo.catClass.startsWith('cat-'));
assert.equal(typeof padsInfo.paramId, 'number');

const toolbarHtml = buildAxionikToolbarHtml([], ['Default', '<script>x</script>'], 'Default', 'ordinal');
assert.equal(toolbarHtml.includes('<script>'), false);
assert.ok(toolbarHtml.includes('Default'));

const bankState = createInitialBankDrawerState(['models', 'library']);
bankState.currentBank = { models: [], presets: [], totalModels: 0, totalPresets: 0 };
const builtChips = buildBankChipItems(bankState, {
  onSelectModel: () => {},
  onExportModel: () => {},
});
assert.ok(builtChips !== null);
assert.equal(builtChips.activeId, 'all');
assert.equal(builtChips.items.length, 11);

console.log('  [OK] 2. AudioPreviewService & BankDrawer helpers verified headlessly');
console.log('=== ALL P2.3 OLEADA 1D MODULAR CHECKS PASSED ===');
