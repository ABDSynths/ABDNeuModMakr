import assert from 'node:assert/strict';
import {
  assertBarrelCoverage,
  assertConsumersDeclared,
  findUnregisteredBarrels,
  type BarrelSpec,
  scanImports,
} from './support/barrels.ts';

const B = (barrel: string, dir: string, priv: string[] = [], external: string[] = []): BarrelSpec => ({
  barrel,
  dir,
  private: priv,
  external,
});
const C = (barrel: string, dir: string): BarrelSpec => ({ barrel, dir, ext: '.css' });

/** Todo barrel/orquestador del proyecto y los modulos que deja fuera de su API. */
const BARRELS: BarrelSpec[] = [
  B('src/core/types.ts', 'src/core/types'),
  B('src/core/abdbank.ts', 'src/core/abdbank'),
  B('src/ui/AiCoverGeneratorModal.ts', 'src/ui/cover', [
    'actions', 'bindEvents', 'contextSummary', 'declarations', 'providerKeyStatus', 'renderControls', 'renderPreview', 'renderShell',
  ]),
  C('src/styles/05-drawers.css', 'src/styles/drawers'),
  C('src/styles/10-settings-modal.css', 'src/styles/settings-modal'),
  B('src/core/timeCapsule.ts', 'src/core/capsule', [
    'buildContext', 'compatibilityEntries', 'coverAdoption', 'entryRouting', 'layerEntries', 'layerStats', 'manifest', 'modelParseFiles', 'provenance', 'zipExpansion',
  ]),
  B('src/core/wizard/musicianWizard.ts', 'src/core/wizard/engine', [
    'analysis', 'levels', 'mappingMulti', 'mappingSingle', 'resultLabels', 'roleDecision',
  ]),
  B('src/ui/UniversalImportModal.ts', 'src/ui/import/universal', [
    'bindEvents', 'dropzoneBindings', 'dropZoneView', 'fileSelection', 'inspectionState', 'neuronBankFlow', 'preflightView', 'proceed', 'programPicker', 'renderShell', 'zipProgramFlow',
  ], ['../core/import/presetPropagation.ts']),
  C('src/styles/03-knob-process.css', 'src/styles/knob-process'),
  C('src/styles/12-audio-lab.css', 'src/styles/audio-lab'),
  C('src/styles/18-modal-recorder.css', 'src/styles/modal-recorder'),
  C('src/styles/19-modal-canonical.css', 'src/styles/modal-canonical'),
  B('src/ui/ProcessPanel.ts', 'src/ui/process', [
    'constants', 'expandedEvents', 'expandedHeader', 'expandedView', 'hudIdentityEngine', 'hudMetaArtwork',
    'railEvents', 'railView', 'status', 'viewData',
  ]),
  B('src/ui/RawSamplerExportModal.ts', 'src/ui/rawSamplerExport', [
    'bindEvents', 'exportRun', 'shellHtml', 'shellSettings', 'state',
  ]),
  B('src/ui/ZoneRibbon.ts', 'src/ui/zoneRibbon', [
    'audition', 'events', 'overlaps', 'ribbonHtml', 'ruler', 'split', 'watermark', 'zoneBlock',
  ], ['../core/dsp/audioSlicer/SlicerTypes.ts']),
  B('src/core/i18n.ts', 'src/core/i18n', [
    'dictionary', 'locales/bankDrawer', 'locales/navbar', 'locales/processPanel', 'locales/ribbonKeyboard', 'locales/spectralView', 'locales/telemetryDrawer', 'locales/terms', 'locales/zoneInspector',
  ]),
  B('src/core/ai/aiHonesty.ts', 'src/core/ai/honesty'),
  B('src/core/ai/ModelArtworkGenerator.ts', 'src/core/ai/artwork', [
    'motifRulesKeysStrings', 'motifRulesPercSynth', 'motifRulesWindsPlucked', 'providerReplicate', 'providersClaudeHfBridge', 'providersDirect',
  ]),
  B('src/core/autoSampler/MidiAutoSampleSession.ts', 'src/core/autoSampler/session', ['sliceToZones']),
  B('src/core/bankService.ts', 'src/core/bank', ['bankAxionikDb', 'bankExport', 'bankSublibraries']),
  B('src/core/bridge/BridgeClient.ts', 'src/core/bridge', ['BridgeClient', 'bridgeLibrary', 'bridgeModels']),
  B('src/core/CoreService.ts', 'src/core/pipeline', [
    'bankOps', 'configOps', 'extendedRegionOps', 'importOps', 'loopEditorOps', 'masterWaveOps', 'parameterSets', 'persistenceOps', 'pipelineAudioLayer', 'pipelineBase',
    'pipelineProcessAndRegionsLayer', 'pipelineSessionZonesLayer', 'processOps', 'resynthOps', 'sampleBufferOps', 'sampleInspectOps', 'sessionHistoryOps', 'spectralOps', 'types', 'zoneOps',
  ]),
  B('src/core/dsp/MasterWaveEnhancer.ts', 'src/core/dsp/masterWave'),
  B('src/core/dsp/PipelineConditioningSteps.ts', 'src/core/dsp/conditioning', [
    'checklistPhase0And1EarlyRows', 'checklistPhase1LateRows', 'checklistPhase2And3Rows', 'phase1NormalizePass', 'phase1PerSamplePass', 'phase1UpsampleStep',
  ]),
  B('src/core/dsp/UnifiedSpectralSurface.ts', 'src/core/dsp/spectralSurface', ['frameWarping', 'nodeBlending', 'voicePostProcess']),
  B('src/core/expandedModelWriter.ts', 'src/core/expandedModel', [
    'articulationMapper', 'regionMapper', 'resynatorsAndMorph', 'spectralFrameMapper',
  ]),
  B('src/core/import/modelImportService.ts', 'src/core/import/model', ['legacyZoneBuilder', 'sessionHydrator', 'sphereSummary']),
  B('src/core/import/rawSampler/index.ts', 'src/core/import/rawSampler', ['index']),
  B('src/core/import/neuronBank/index.ts', 'src/core/import/neuronBank', ['index']),
  B('src/core/ai/copilot/manualKb/index.ts', 'src/core/ai/copilot/manualKb', ['index']),
  B('src/ui/preflightGate/index.ts', 'src/ui/preflightGate', ['index']),
  B('src/core/autoSampler/drumMap/index.ts', 'src/core/autoSampler/drumMap', ['index', 'hits', 'json', 'txt', 'yaml']),
  B('src/app/import/handlers/index.ts', 'src/app/import/handlers', ['index']),
  B('src/app/import/triage/index.ts', 'src/app/import/triage', [
    'batch', 'definitionSingle', 'index', 'sf2Single', 'sfzSingle', 'single',
  ]),
  B('src/core/storage/neuronAsset/index.ts', 'src/core/storage/neuronAsset', ['index']),
  B('src/core/sessionSchema.ts', 'src/core/schema', [
    'processAudioConfigValidators', 'processMetadataValidators', 'zoneAndRegionValidators',
  ]),
  B('src/ui/modelConfig/events/index.ts', 'src/ui/modelConfig/events', ['index']),
  B('src/ui/chopper/chopperSessionOps.ts', 'src/ui/chopper/session', ['stemRun']),
  B('src/ui/chopper/chopperFileOps.ts', 'src/ui/chopper', ['a11yKeyboard', 'actionEventOps', 'auditionOps', 'bindEventsOps', 'canvasOps', 'chopperCanvasContextMenuEvents', 'chopperCanvasDoubleClickEvents', 'chopperCanvasPointerEvents', 'chopperFileOps', 'chopperRenderTemplate', 'chopperSessionOps', 'eventsOps', 'modal/boundaryOps', 'modal/context', 'modal/lifecycle', 'modal/sliceOps', 'modal/state', 'renderOps', 'session/confirmModal', 'session/injectLoop', 'session/injectSlices', 'session/reconcile', 'session/stemModal', 'session/stemRun', 'session/whisperAlign', 'themeOps', 'types']),
  B('src/ui/recorder/takeOps.ts', 'src/ui/recorder/takes'),
  B('src/ui/recorder/renderOps.ts', 'src/ui/recorder/render', ['inspectorEvents', 'inspectorHtml', 'shellHtml']),
  B('src/ui/zoneInspector/zoneTemplates.ts', 'src/ui/zoneInspector/templates', [
    'modelCommonPlaybackAndArt', 'modelMasterAndCapsule', 'regionLoopCanvasHtml', 'regionOverridesHtml',
  ]),
];

/** Indices de paquete: agregan muchos directorios, no son barrels de uno. */
const AGGREGATORS = new Set(['src/core/index.ts']);

const refs = scanImports();
let modules = 0;
let reExported = 0;
let consumers = 0;

// 1. Cada barrel: una linea por modulo, sin duplicados, huerfanos ni destinos rotos.
for (const spec of BARRELS) {
  const coverage = assertBarrelCoverage(spec);
  modules += coverage.modules;
  reExported += coverage.reExported;
  if (spec.ext !== '.css') consumers += assertConsumersDeclared(spec, refs);
}

// 2. Nada que parezca un barrel puede quedarse fuera del registro.
const unregistered = findUnregisteredBarrels(new Set(BARRELS.map((spec) => spec.barrel)), AGGREGATORS);
assert.deepEqual(unregistered, [], `unregistered barrels (add them to BARRELS): ${unregistered.join(' | ')}`);

// 3. Los barrels registrados no duplican entradas ni directorios.
assert.equal(new Set(BARRELS.map((spec) => spec.barrel)).size, BARRELS.length, 'BARRELS has duplicate entries');
assert.deepEqual(
  BARRELS.filter((spec) => spec.ext === '.css').map((spec) => spec.barrel),
  [
    'src/styles/05-drawers.css',
    'src/styles/10-settings-modal.css',
    'src/styles/03-knob-process.css',
    'src/styles/12-audio-lab.css',
    'src/styles/18-modal-recorder.css',
    'src/styles/19-modal-canonical.css',
  ],
  'only the CSS orchestrators may use ext: .css',
);

console.log('=== P2.7 Barrel Contract Suite (project-wide) ===');
console.log(`  [OK] 1. ${BARRELS.length} barrels: ${modules} modules, ${reExported} re-export lines, ${consumers} consumer symbols`);
console.log('  [OK] 2. no unregistered barrels: every split directory is covered by one barrel');
console.log('  [OK] 3. registry is exhaustive and free of duplicates');
console.log('=== ALL P2.7 BARREL CONTRACT CHECKS PASSED ===');
