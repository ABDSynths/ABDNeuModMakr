import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  consumeMigrationNotes,
  detectSessionMigrationNotes,
  noteSessionMigration,
  parseSessionJson,
  sanitizeArticulation,
  sanitizeSfzIntrospection,
  SESSION_MAGIC,
} from '../src/core/sessionSchema.ts';
import { renderLoopControlsCardHtml } from '../src/ui/loopEditor/templateControlsHtml.ts';
import { renderSpectralEmptyHtml } from '../src/ui/spectralView/templateHtml.ts';
import { magnitudeToHeatColor } from '../src/ui/spectralView/themeColors.ts';
import { findLiteralColors } from './support/cssColors.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const OLEADA_2A_MODULES = [
  'src/ui/SpectralView.ts',
  'src/ui/spectralView/types.ts',
  'src/ui/spectralView/themeColors.ts',
  'src/ui/spectralView/templateHtml.ts',
  'src/ui/spectralView/eventsAndHover.ts',
  'src/ui/spectralView/drawSpectrogram.ts',
  'src/ui/spectralView/drawPartials.ts',
  'src/ui/spectralView/drawWaveformAndLog.ts',
  'src/ui/spectralView/canvasRenderer.ts',
  'src/ui/LoopEditorModal.ts',
  'src/ui/loopEditor/types.ts',
  'src/ui/loopEditor/fileAndDemoOps.ts',
  'src/ui/loopEditor/templateControlsHtml.ts',
  'src/ui/loopEditor/templateHtml.ts',
  'src/ui/loopEditor/bindControlEvents.ts',
  'src/ui/loopEditor/bindCanvasEvents.ts',
  'src/ui/loopEditor/drawCanvas.ts',
  'src/core/sessionSchema.ts',
  'src/core/schema/constantsAndGuards.ts',
  'src/core/schema/articulationSanitizer.ts',
  'src/core/schema/sfzSanitizer.ts',
  'src/core/schema/zoneAndRegionValidators.ts',
  'src/core/schema/processAudioConfigValidators.ts',
  'src/core/schema/processMetadataValidators.ts',
  'src/core/schema/processConfigValidator.ts',
  'src/core/schema/migrationNotes.ts',
] as const;

console.log('=== P2.3 Oleada 2A Modularity Suite (SpectralView + LoopEditorModal + sessionSchema) ===');

// 1. Line ceiling (< 200) and hygiene across all 26 Oleada 2A files + runner/test
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const forbiddenUiMods = ['ResynatorV2Wasm', 'WavDecoder', 'DwopDecompressor', 'SliceFileParser', 'AudioSlicerEngine', 'LoopEditorTools', 'KontaktParser', 'ZipArchive', 'rawSamplerParsers', 'neuronBankImporter', 'importPreflight', 'presetPropagation'];
for (const rel of [...OLEADA_2A_MODULES, 'tests/p2_modular_oleada2a.test.ts', 'tests/run_all.ts']) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = src.split(/\r?\n/).length;
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(glyphRegex.test(src), false, `${rel} contains emoji/glyph`);
  for (const line of clean.split(/\r?\n/)) {
    const t = line.trim();
    if (t.startsWith('//') || t.startsWith('*')) continue;
    assert.equal(/(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/.test(line), false, `${rel} uses any: ${t}`);
  }
  if (rel.startsWith('src/ui/')) {
    assert.deepEqual(findLiteralColors(clean, { names: false }), [], `${rel} has hardcoded color`);
    const rx = /^\s*import\s+(?!type\b)[\s\S]*?\sfrom\s+['"]([^'"]+)['"]/gm;
    for (const m of clean.matchAll(rx)) {
      assert.equal(forbiddenUiMods.some((mod) => m[1].includes(mod)), false, `${rel} bypasses CoreService -> ${m[1]}`);
    }
  }
}
console.log('  [OK] 1. All 26 Oleada 2A modules strictly < 200 lines & hygiene/boundary compliant');

// 2. Functional smoke checks on sessionSchema & extracted UI helpers
const validSession = parseSessionJson(
  JSON.stringify({
    magic: SESSION_MAGIC,
    session: {
      name: 'Oleada2A',
      zones: [{ lowKey: 0, rootKey: 60, highKey: 127, sampleLow: 'piano_c4.wav' }],
      processConfig: { modelNumber: 1, modelName: 'Piano', complexity: 8, parameterSet: 0, targetFormat: 'dual' },
    },
  })
);
assert.equal(validSession.name, 'Oleada2A');
assert.equal(validSession.zones[0]?.rootKey, 60);

assert.throws(
  () =>
    parseSessionJson(
      JSON.stringify({
        zones: [{ lowKey: 0, rootKey: 60, highKey: 127 }],
        processConfig: {
          modelNumber: 1,
          modelName: 'BadSSRF',
          complexity: 8,
          parameterSet: 0,
          targetFormat: 'dual',
          masterWaveConfig: { aiBridgeEndpoint: 'http://169.254.169.254/latest' },
        },
      })
    ),
  /blocked/i
);
assert.ok(sanitizeArticulation({ ampEnvEnabled: true, voiceMode: 'legato' })?.voiceMode === 'legato');
assert.equal(sanitizeSfzIntrospection({ keyswitches: [{ note: 24, label: 'Ks' }] })?.keyswitches[0]?.note, 24);

const notes = detectSessionMigrationNotes({ processConfig: { aiConfig: {} } });
assert.deepEqual(notes, ['ai-stages-6-8-defaulted', 'unified-surface-defaulted']);
noteSessionMigration({ processConfig: {} });
assert.equal(consumeMigrationNotes().length >= 1, true);
assert.deepEqual(consumeMigrationNotes(), []);

assert.ok(magnitudeToHeatColor(0.5, [10, 10, 10], [20, 40, 60], [30, 180, 90], [220, 140, 20]).startsWith('rgb('));
assert.ok(renderSpectralEmptyHtml().includes('spectral-view-panel is-empty'));
assert.ok(renderLoopControlsCardHtml(null, true, 'pitch_periodic', false, false).includes('sel-loop-algo-picker'));
console.log('  [OK] 2. sessionSchema validation, migration notes, and UI templates verified');
console.log('=== ALL P2.3 OLEADA 2A MODULAR CHECKS PASSED ===');
