import assert from 'node:assert/strict';
import { lineCount, read } from './support/sourceScan.ts';

// 4A frontier: barrels must stay thin and preserve public contracts.
const FRONTIER_FILES = [
  'src/ui/chopper/chopperFileOps.ts',
  'src/ui/chopper/eventsOps.ts',
  'src/ui/chopper/renderOps.ts',
  'src/ui/zoneInspector/drawerRenderOps.ts',
];

for (const rel of FRONTIER_FILES) {
  const lines = lineCount(read(rel));
  assert.ok(lines < 200, `${rel} exceeds 199 lines (${lines})`);
}
console.log('  [OK] 4A frontier files are thin barrels (< 200 lines)');

for (const [rel, symbol] of [
  ['src/ui/chopper/chopperFileOps.ts', 'open'],
  ['src/ui/chopper/chopperFileOps.ts', 'loadAudioFile'],
  ['src/ui/chopper/eventsOps.ts', 'bindCanvasInteraction'],
  ['src/ui/chopper/renderOps.ts', 'render'],
  ['src/ui/zoneInspector/drawerRenderOps.ts', 'renderDrawer'],
] as const) {
  assert.ok(read(rel).includes(symbol), `${rel} lost ${symbol}`);
}
console.log('  [OK] 4A public contracts preserved');

// 400-499 band: tracked files must stay in band with exact ceilings.
const BAND_MIN = 400;
const BAND_MAX = 499;
const BAND_BUDGET = 20;
const BAND_FILES: ReadonlyArray<readonly [string, number]> = [
  ['src/app/import/directoryImport.ts', 411],
  ['src/app/import/mixedImport.ts', 453],
  ['src/core/CoreService.ts', 495],
  ['src/core/ai/ProceduralAcousticArtwork.ts', 474],
  ['src/core/bank/bankAxionikDb.ts', 422],
  ['src/core/bankService.ts', 482],
  ['src/core/bridge/BridgeClient.ts', 490],
  ['src/core/coverArtwork.ts', 471],
  ['src/core/dsp/AudioSlicerEngine.ts', 439],
  ['src/core/dsp/LoopEditorTools.ts', 405],
  ['src/core/dsp/PipelineRunner.ts', 448],
  ['src/core/import/importPreflight.ts', 494],
  ['src/core/midi/WebMidiAutoSamplerService.ts', 415],
  ['src/core/pipeline/importOps.ts', 458],
  ['src/styles/01-layout-shell.css', 447],
  ['src/ui/MultiInstrumentModal.ts', 435],
  ['src/ui/ZoneInspector.ts', 491],
  ['src/ui/settings/tabGeneral.ts', 440],
  ['src/ui/settings/tabWeb.ts', 447],
  ['src/ui/zoneInspector/drawerSampleEventOps.ts', 468],
];

assert.equal(BAND_FILES.length, BAND_BUDGET, `band rows ${BAND_FILES.length} vs budget ${BAND_BUDGET}`);

for (const [rel, ceiling] of BAND_FILES) {
  const size = lineCount(read(rel));
  assert.ok(size >= BAND_MIN && size <= BAND_MAX, `${rel} left the 400-499 band (${size})`);
  assert.equal(size, ceiling, `${rel} drifted (${size} vs ${ceiling})`);
}
console.log(`  [OK] src 400-499 band: ${BAND_FILES.length}/${BAND_BUDGET} rows stable`);

console.log('=== ALL P2.24 OLEADA 4A MODULAR CHECKS PASSED ===');