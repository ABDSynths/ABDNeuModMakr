import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AXIONIK_EXPANDED_ENGINE_PROFILE } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import {
  applyDynamicBandDeEsserDsp,
  buildPipelineChecklistRows,
  createDefaultPipelineChecklistSelection,
  executeCanonicalPhase1SampleConditioning,
  generatePipelineModelArtwork,
  type BuildPipelineChecklistInput,
  type PipelineStepDescriptor,
} from '../src/core/dsp/PipelineConditioningSteps.ts';
import {
  buildAxionikExpandedModel,
  buildSpectralModel,
  deriveRequiredCaps,
  deriveResonatorShapersFromDescriptors,
  EXPANDED_MODEL_V2_CAPSULE_PATH,
  preflightExpandedModelForAxionik,
  serializeExpandedModel,
  type ExpandedModelWriterInput,
  type ExpandedSpectralSource,
} from '../src/core/expandedModelWriter.ts';
import { PARAMETER_SETS, WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const OLEADA_2C_MODULES = [
  'src/core/dsp/PipelineConditioningSteps.ts',
  'src/core/dsp/conditioning/typesAndDefaults.ts',
  'src/core/dsp/conditioning/checklistPhase0And1EarlyRows.ts',
  'src/core/dsp/conditioning/checklistPhase1LateRows.ts',
  'src/core/dsp/conditioning/checklistPhase2And3Rows.ts',
  'src/core/dsp/conditioning/deEsserDsp.ts',
  'src/core/dsp/conditioning/phase1PerSamplePass.ts',
  'src/core/dsp/conditioning/phase1UpsampleStep.ts',
  'src/core/dsp/conditioning/phase1NormalizePass.ts',
  'src/core/dsp/conditioning/executePhase1Conditioning.ts',
  'src/core/dsp/conditioning/pipelineArtwork.ts',
  'src/core/WebAudioPipeline.ts',
  'src/core/pipeline/parameterSets.ts',
  'src/core/pipeline/pipelineBase.ts',
  'src/core/pipeline/pipelineSessionZonesLayer.ts',
  'src/core/pipeline/pipelineAudioLayer.ts',
  'src/core/pipeline/pipelineProcessAndRegionsLayer.ts',
  'src/core/expandedModelWriter.ts',
  'src/core/expandedModel/types.ts',
  'src/core/expandedModel/shapersAndBark.ts',
  'src/core/expandedModel/spectralFrameMapper.ts',
  'src/core/expandedModel/spectralModelBuilder.ts',
  'src/core/expandedModel/regionMapper.ts',
  'src/core/expandedModel/articulationMapper.ts',
  'src/core/expandedModel/resynatorsAndMorph.ts',
  'src/core/expandedModel/buildExpandedModel.ts',
] as const;

console.log('=== P2.3 Oleada 2C Modularity Suite (PipelineConditioningSteps + WebAudioPipeline + expandedModelWriter) ===');

// 1. Line ceiling (< 200) and zero-any / zero-emoji hygiene across all 26 modules
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
for (const rel of [...OLEADA_2C_MODULES, 'tests/p2_modular_oleada2c.test.ts', 'tests/run_all.ts']) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lines = src.split(/\r?\n/).length;
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);
  assert.equal(glyphRegex.test(src), false, `${rel} contains emoji/glyph`);
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const line of clean.split(/\r?\n/)) {
    const t = line.trim();
    if (t.startsWith('//') || t.startsWith('*')) continue;
    assert.equal(/(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/.test(line), false, `${rel} uses any: ${t}`);
  }
}
console.log('  [OK] 1. All 26 Oleada 2C modules strictly < 200 lines & hygiene compliant');

// 2. PipelineConditioningSteps checklist + de-esser smoke check
const checklistInput: BuildPipelineChecklistInput = {
  workingMode: 'extended',
  keyMappingMode: 'chromatic',
  isBatchMode: false,
  totalModelsCount: 1,
  totalSamplesCount: 2,
  hasLegacyClassicOnlySources: false,
  hasUncoveredMidiKeys: false,
  hasExistingCoverArtwork: false,
  sampleNames: ['A.wav', 'B.wav'],
  engineCtx: { isBridgeConnected: false, isCloudReady: false },
};
const rows: PipelineStepDescriptor[] = buildPipelineChecklistRows(checklistInput);
assert.equal(rows.length, 15);
assert.deepEqual(rows.map((r) => r.stepNumber), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
assert.equal(createDefaultPipelineChecklistSelection({ workingMode: 'classic', keyMappingMode: 'chromatic', hasLegacyClassicOnlySources: false }).steps.compileExtendedResinator2, false);
assert.equal(createDefaultPipelineChecklistSelection({ workingMode: 'extended', keyMappingMode: 'drum', hasLegacyClassicOnlySources: false }).normalizeGroupRelativeForDrums, true);
assert.equal(typeof executeCanonicalPhase1SampleConditioning, 'function');
assert.equal(typeof generatePipelineModelArtwork, 'function');

const sibilant = new Float32Array(2048);
for (let i = 0; i < sibilant.length; i++) sibilant[i] = 0.8 * Math.sin((2 * Math.PI * 7000 * i) / 44100);
const deEssed = applyDynamicBandDeEsserDsp(sibilant, 44100);
assert.equal(deEssed.length, sibilant.length);
const rmsIn = Math.sqrt(sibilant.reduce((s, v) => s + v * v, 0) / sibilant.length);
const rmsOut = Math.sqrt(deEssed.reduce((s, v) => s + v * v, 0) / deEssed.length);
assert.ok(rmsOut < rmsIn * 0.9, 'De-esser must attenuate 7 kHz burst');
console.log('  [OK] 2. PipelineConditioningSteps 15-step checklist & De-Esser verified');

// 3. WebAudioPipeline CoreService inheritance chain check
assert.equal(PARAMETER_SETS.length, 10);
assert.ok(WebAudioPipeline.MAX_IMPORT_FILE_BYTES > 0 && WebAudioPipeline.MAX_IMPORT_FILES > 0);
const core = new WebAudioPipeline();
await core.init();
await core.newSession('Oleada2C');
await core.addZone(64, 'Lead64.wav');
assert.equal(core.getZones().length, 2);
core.undo();
assert.equal(core.getZones().length, 1);
assert.equal(typeof core.media.decodeWav, 'function');
assert.equal(typeof core.slicer.sliceAudioBuffer, 'function');
assert.equal(typeof core.loopTools.findSmartAutoLoop, 'function');
assert.equal(typeof core.importers.parseUniversalSamplerCapped, 'function');
core.dispose();
console.log('  [OK] 3. WebAudioPipeline CoreService chain & history flow verified');

// 4. expandedModelWriter barrel & preflight check
const amps = new Float32Array([0.9, 0.4, 0.2, 0.1]);
const offs = new Float32Array([0, 1, -1, 2]);
const spec: ExpandedSpectralSource = {
  frameCount: 2,
  frameSpanHz: 55,
  gridFixed: true,
  ampsOf: () => amps,
  offsetsOf: () => offs,
  f0At: () => 220,
  isLayered: () => false,
  layerCount: 1,
  numFramesOf: () => 2,
  ampsOfLayer: () => amps,
  offsetsOfLayer: () => offs,
  f0AtLayer: () => 220,
  layerNameAt: () => 'Root',
  layerWeightAt: () => 1,
  frameWeightAt: () => 1,
};
const writerInput: ExpandedModelWriterInput = {
  slot: 1,
  modelName: 'OLEADA2C',
  expandedName: 'Oleada 2C Synth',
  processConfig: { modelNumber: 1, modelName: 'OLEADA2C', complexity: 8, parameterSet: 0 },
  spectral: spec,
  regions: [{ id: 'r1', sampleName: 'lead.wav', lowKey: 0, highKey: 127, rootKey: 60, lowVel: 1, highVel: 127, detune: 0, volume: 0, pan: 0, pitchKeytrack: 100, trigger: 'attack', keyFadeIn: 0, keyFadeOut: 0, velFadeIn: 0, velFadeOut: 0, fadeCurve: 'linear', loopMode: 'no_loop', loopStart: 0, loopEnd: 0, loopCrossfadeMs: 0 }],
};
assert.equal(EXPANDED_MODEL_V2_CAPSULE_PATH, '05_extended_model/axionik-expanded.json');
const shapers = deriveResonatorShapersFromDescriptors({ harmonicity: 0.7 });
assert.ok((shapers?.residualMix ?? 0) >= 0.05, `residualMix too low: ${shapers?.residualMix}`);
assert.equal(buildSpectralModel(spec).partialCount, 4);
assert.equal(typeof deriveRequiredCaps, 'function');
const doc = buildAxionikExpandedModel(writerInput);
assert.equal(JSON.parse(serializeExpandedModel(doc)).identity.expandedName, 'Oleada 2C Synth');
assert.equal(preflightExpandedModelForAxionik(doc, AXIONIK_EXPANDED_ENGINE_PROFILE).ok, true);
console.log('  [OK] 4. expandedModelWriter barrel & preflight verified');
console.log('=== ALL P2.3 OLEADA 2C MODULAR CHECKS PASSED ===');
