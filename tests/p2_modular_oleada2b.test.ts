import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MidiCapturedNoteEvent } from '@abdsynths/shared/contracts/recordingSession';
import { DEFAULT_AUTOSAMPLER_CONFIG } from '../src/core/autoSampler/MidiAutoSampleSession.ts';
import * as MasterWaveEnhancer from '../src/core/dsp/MasterWaveEnhancer.ts';
import type {
  AiEnhancementRequest,
  AiEnhancementResponse,
  AiModelCapability,
  AudioEnhancementProvider,
} from '../src/core/dsp/MasterWaveEnhancer.ts';
import { renderVelocityFieldsHtml } from '../src/ui/recorder/deck/deckTemplateVelocityHtml.ts';
import { buildAutoSamplerGridTableHtml } from '../src/ui/recorder/deck/gridModelAndHtml.ts';
import { createCoreTakeDspBoundary } from '../src/core/pipeline/takeDspFacade.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { assertCssPartial } from './support/cssGuard.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const OLEADA_2B_MODULES = [
  'src/ui/recorder/deckOps.ts',
  'src/ui/recorder/deck/deckTemplateMidiAndRangeHtml.ts',
  'src/ui/recorder/deck/deckTemplateVelocityHtml.ts',
  'src/ui/recorder/deck/deckTemplatePanelsAndFooterHtml.ts',
  'src/ui/recorder/deck/gridModelAndHtml.ts',
  'src/ui/recorder/deck/gridEvents.ts',
  'src/ui/recorder/deck/bindDeckCoreEvents.ts',
  'src/ui/recorder/deck/bindDeckDrumAndPostEvents.ts',
  'src/core/dsp/MasterWaveEnhancer.ts',
  'src/core/dsp/masterWave/aiBridgeProvider.ts',
  'src/core/dsp/masterWave/loopExpansion.ts',
  'src/core/dsp/masterWave/spatialOps.ts',
  'src/core/dsp/masterWave/dspEnhancement96k.ts',
  'src/core/dsp/masterWave/promoteBuffer.ts',
  'src/core/dsp/masterWave/regenerateFromModel.ts',
  'src/core/dsp/masterWave/regenerateFromLegacy.ts',
  'src/styles/02-zone-table.css',
  'src/styles/zone-table/ribbon-header-blocks.css',
  'src/styles/zone-table/ribbon-velocity-ruler.css',
  'src/styles/zone-table/table-core-live-note.css',
  'src/styles/zone-table/audition-overlays.css',
  'src/styles/zone-table/table-columns-actions.css',
  'src/styles/zone-table/toolbar-keymap-drums.css',
  'src/styles/zone-table/drum-selector-footer-inspector.css',
] as const;

console.log('=== P2.3 Oleada 2B Modularity Suite (deckOps + MasterWaveEnhancer + 02-zone-table.css) ===');

// 1. Line ceiling (< 200), hygiene & CoreService boundary across all 24 Oleada 2B modules
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const forbiddenUiMods = ['ResynatorV2Wasm', 'WavDecoder', 'DwopDecompressor', 'SliceFileParser', 'AudioSlicerEngine', 'LoopEditorTools', 'KontaktParser', 'ZipArchive', 'rawSamplerParsers', 'neuronBankImporter', 'importPreflight', 'presetPropagation'];
for (const rel of [...OLEADA_2B_MODULES, 'tests/p2_modular_oleada2b.test.ts', 'tests/run_all.ts']) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = src.split(/\r?\n/).length;
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  assert.equal(glyphRegex.test(src), false, `${rel} contains emoji/glyph`);
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  if (rel.endsWith('.ts')) {
    for (const line of clean.split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith('//') || t.startsWith('*')) continue;
      assert.equal(/(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/.test(line), false, `${rel} uses any: ${t}`);
    }
  }
  if (rel.endsWith('.css')) {
    // 02-zone-table.css es el orquestador de la oleada: su trabajo es importar.
    assertCssPartial(rel, src, { allowImports: rel === 'src/styles/02-zone-table.css' });
  } else if (rel.startsWith('src/ui/')) {
    assert.deepEqual(findLiteralColors(clean, { names: false }), [], `${rel} has hardcoded color`);
  }
  if (rel.startsWith('src/ui/')) {
    const rx = /^\s*import\s+(?!type\b)[\s\S]*?\sfrom\s+['"]([^'"]+)['"]/gm;
    for (const m of clean.matchAll(rx)) {
      assert.equal(forbiddenUiMods.some((mod) => m[1].includes(mod)), false, `${rel} bypasses CoreService -> ${m[1]}`);
    }
  }
}
console.log('  [OK] 1. All 24 Oleada 2B modules strictly < 200 lines & hygiene/boundary compliant');

// 2. CSS orchestrator imports all 7 partials in exact cascade order
const zoneCss = fs.readFileSync(path.join(ROOT, 'src/styles/02-zone-table.css'), 'utf8');
const expectedCssImports = [
  "./zone-table/ribbon-header-blocks.css",
  "./zone-table/ribbon-velocity-ruler.css",
  "./zone-table/table-core-live-note.css",
  "./zone-table/audition-overlays.css",
  "./zone-table/table-columns-actions.css",
  "./zone-table/toolbar-keymap-drums.css",
  "./zone-table/drum-selector-footer-inspector.css",
];
const actualCssImports = Array.from(zoneCss.matchAll(/@import\s+'([^']+)';/g)).map((m) => m[1]);
assert.deepEqual(actualCssImports, expectedCssImports);
console.log('  [OK] 2. 02-zone-table.css orchestrator imports all 7 CSS partials in exact order');

// 3. MasterWaveEnhancer barrel contract & DSP ops
const _typeCheck: [
  AiModelCapability | null,
  AiEnhancementRequest | null,
  AiEnhancementResponse | null,
  AudioEnhancementProvider | null,
] = [null, null, null, null];
assert.equal(_typeCheck.length, 4);
for (const sym of [
  'DEFAULT_MASTER_WAVE_CONFIG',
  'HttpAiBridgeProvider',
  'registerAiEnhancementProvider',
  'getActiveAiEnhancementProvider',
  'findOptimalZeroCrossingLoop',
  'expandShortLoopAndRelocate',
  'expandSpatialChannels',
  'downmixToClassicMono44k1',
  'applyDspEnhancement96k',
  'promoteBufferToMasterWave',
  'regenerateMasterWaveFromModel',
  'regenerateMasterWaveFromLegacyBinaries',
] as const) {
  assert.ok(sym in MasterWaveEnhancer, `Missing MasterWaveEnhancer export: ${sym}`);
}
const mono = new Float32Array(2400).fill(0.25);
const stereo = MasterWaveEnhancer.expandSpatialChannels([mono], 48000, 'stereo');
assert.equal(stereo.length, 2);
const quad = MasterWaveEnhancer.expandSpatialChannels([mono], 48000, 'quad-surround');
assert.equal(quad.length, 4);
const downmixed = MasterWaveEnhancer.downmixToClassicMono44k1(quad, 48000);
assert.ok(downmixed.length > 2000 && downmixed.length <= 2400);
const enhanced = MasterWaveEnhancer.applyDspEnhancement96k([new Float32Array(1024).fill(0.1)], 96000, {
  originalSampleRate: 44100,
  enableDenoiseGate: true,
  enableBandwidthExtension: true,
});
assert.equal(enhanced[0].length, 1024);
assert.ok(enhanced[0].every((s) => s >= -0.995 && s <= 0.995));
console.log('  [OK] 3. MasterWaveEnhancer barrel & DSP functions verified');

// 4. Deck UI templates (melodic grid with rowspan, drum grid escaping, manual velocity viz)
const baseEvt = (overrides: Partial<MidiCapturedNoteEvent>): MidiCapturedNoteEvent => ({
  index: 0,
  status: 'recorded',
  midiNote: 36,
  noteName: 'C2',
  velocity: 100,
  velocityLayerIndex: 0,
  roundRobinIndex: 0,
  lowKey: 36,
  highKey: 39,
  lowVel: 1,
  highVel: 127,
  noteOnFrame: 0,
  noteOffFrame: 4000,
  tailEndFrame: 6000,
  ...overrides,
});
const melodic = buildAutoSamplerGridTableHtml(
  [baseEvt({}), baseEvt({ index: 1, midiNote: 40, noteName: 'E2' })],
  false,
  false,
  createCoreTakeDspBoundary()
);
assert.ok(melodic.html.includes('nmm-as-matrix-table') && melodic.html.includes('rowspan="2"'));
const drum = buildAutoSamplerGridTableHtml(
  [baseEvt({ customName: '<Kick & 1>' })],
  true,
  false,
  createCoreTakeDspBoundary()
);
assert.ok(drum.html.includes('MIDI 36') && drum.html.includes('&lt;Kick &amp; 1&gt;'));
const velHtml = renderVelocityFieldsHtml(
  { ...DEFAULT_AUTOSAMPLER_CONFIG, velocityCurve: 'manual_table', manualVelocities: [40, 90, 127], velocityLayers: 3 },
  false,
  createCoreTakeDspBoundary()
);
assert.ok(velHtml.includes('nmm-vel-curve-viz') && velHtml.includes('data-manual-vel-idx'));
console.log('  [OK] 4. Deck grid & manual velocity templates verified');
console.log('=== ALL P2.3 OLEADA 2B MODULAR CHECKS PASSED ===');
