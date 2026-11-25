import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AxionikRegion,
  AxionikSpectralFrame,
  AxionikSpectralModel,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import {
  buildAcousticArtworkPrompt,
  extractAcousticInstrumentMotif,
  generateModelArtwork,
} from '../src/core/ai/ModelArtworkGenerator.ts';
import {
  buildScheduleFromConfig,
  DEFAULT_AUTOSAMPLER_CONFIG,
  embedManifestInWavBytes,
  enforceAutoSamplerConfigCoherence,
  extractManifestFromWavBytes,
  LiveMidiCaptureTracker,
  validateManualVelocities,
} from '../src/core/autoSampler/MidiAutoSampleSession.ts';
import {
  buildUnifiedSpectralSurface,
  evaluateUnifiedSpectralSurface,
  resolveAdaptiveSurfaceResolution,
} from '../src/core/dsp/UnifiedSpectralSurface.ts';
import { encodePcm16Wav } from '../src/core/dsp/WavDecoder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkSourceFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '__pycache__' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkSourceFiles(full, exts));
    else if (exts.some((ext) => ent.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function countLines(filePath: string): number {
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;
}

console.log('=== P2.3 Oleada 1E Modularity Suite (UnifiedSpectralSurface + AutoSampler + Artwork) ===');

const EXPECTED_OLEADA1E_FILES = [
  'src/core/dsp/UnifiedSpectralSurface.ts',
  'src/core/dsp/spectralSurface/buildSurface.ts',
  'src/core/dsp/spectralSurface/evaluateSurface.ts',
  'src/core/dsp/spectralSurface/frameWarping.ts',
  'src/core/dsp/spectralSurface/modulationAndLandmarks.ts',
  'src/core/dsp/spectralSurface/nodeBlending.ts',
  'src/core/dsp/spectralSurface/pitchAndResolution.ts',
  'src/core/dsp/spectralSurface/topology.ts',
  'src/core/dsp/spectralSurface/types.ts',
  'src/core/dsp/spectralSurface/voicePostProcess.ts',
  'src/core/autoSampler/MidiAutoSampleSession.ts',
  'src/core/autoSampler/session/configTypes.ts',
  'src/core/autoSampler/session/liveCaptureTracker.ts',
  'src/core/autoSampler/session/manifestPersistence.ts',
  'src/core/autoSampler/session/manualVelocities.ts',
  'src/core/autoSampler/session/pilotAndSweepTypes.ts',
  'src/core/autoSampler/session/processRecording.ts',
  'src/core/autoSampler/session/scheduleAndCoherence.ts',
  'src/core/autoSampler/session/sliceToZones.ts',
  'src/core/autoSampler/session/sweepOrchestrator.ts',
  'src/core/ai/ModelArtworkGenerator.ts',
  'src/core/ai/artwork/motifRulesKeysStrings.ts',
  'src/core/ai/artwork/motifRulesPercSynth.ts',
  'src/core/ai/artwork/motifRulesWindsPlucked.ts',
  'src/core/ai/artwork/promptBuilder.ts',
  'src/core/ai/artwork/providerReplicate.ts',
  'src/core/ai/artwork/providersClaudeHfBridge.ts',
  'src/core/ai/artwork/providersDirect.ts',
  'src/core/ai/artwork/types.ts',
];

const anyRegex = /(:\s*any\b|\bas\s+any\b|<\s*any\b|,\s*any\b|\bany\[\])/;
const glyphRegex = /[\u2600-\u27BF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
const paramPropRegex = /constructor\s*\([^)]*\b(public|private|protected|readonly)\s+\w+/;
const devPathRegex = new RegExp(['des', 'arrollos'].join(''), 'i');

for (const rel of EXPECTED_OLEADA1E_FILES) {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Missing modular Oleada 1E file: ${rel}`);
  const lines = countLines(full);
  assert.ok(lines < 200, `${rel} exceeds 200 lines (${lines})`);

  const raw = fs.readFileSync(full, 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.equal(anyRegex.test(code), false, `Explicit any found in ${rel}`);
  assert.equal(paramPropRegex.test(code), false, `TS param property found in ${rel}`);
  assert.equal(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem|clear)\b/.test(code), false, `Direct storage access in ${rel}`);
  assert.equal(/\bwindow\.(prompt|alert|confirm)\s*\(/.test(code), false, `Blocking window dialog in ${rel}`);
  assert.equal(glyphRegex.test(raw), false, `Emoji/glyph found in ${rel}`);
  assert.equal(devPathRegex.test(raw), false, `Hardcoded dev path in ${rel}`);
}

const oversize1k = walkSourceFiles(path.join(ROOT, 'src'), ['.ts', '.css'])
  .concat(walkSourceFiles(path.join(ROOT, 'bridge'), ['.py']))
  .filter((f) => countLines(f) >= 1000)
  .map((f) => `${path.relative(ROOT, f)} (${countLines(f)}L)`);
assert.deepEqual(oversize1k, [], `Found remaining >=1000L monoliths: ${oversize1k.join(', ')}`);
console.log(`  [OK] 1. ${EXPECTED_OLEADA1E_FILES.length} Oleada 1E modules verified (< 200 lines, 0 monoliths >= 1000L in src/ & bridge/)`);

const frames: AxionikSpectralFrame[] = Array.from({ length: 8 }, (_, idx) => ({
  amps: new Array<number>(8).fill(0.1),
  offsets: new Array<number>(8).fill(0),
  f0Hz: 261.63,
  timeSec: idx * 0.03,
}));
const primarySpectral: AxionikSpectralModel = { partialCount: 8, frameCount: 8, frames };
const regions: AxionikRegion[] = [
  { id: 'r1', sampleRef: 'piano_c4.wav', lowKey: 0, highKey: 66, rootKey: 60, lowVel: 1, highVel: 127 },
  { id: 'r2', sampleRef: 'piano_c5.wav', lowKey: 67, highKey: 127, rootKey: 72, lowVel: 1, highVel: 127 },
];
assert.equal(resolveAdaptiveSurfaceResolution([primarySpectral]).tier, 'compact');
const surface = buildUnifiedSpectralSurface({ regions, primarySpectral });
const voice = evaluateUnifiedSpectralSurface(surface, { midiNote: 64, velocity: 100 });
assert.equal(voice.topology, 'melodic_surface');
assert.equal(voice.frames.length, surface.frameCount);

const velVal = validateManualVelocities([60, 60]);
assert.equal(velVal.valid, false);
assert.equal(velVal.duplicateIndices.length, 2);
const coh = enforceAutoSamplerConfigCoherence(
  { ...DEFAULT_AUTOSAMPLER_CONFIG, velocityLayers: 4, velocityCurve: 'linear' },
  { changedField: 'velocityCurve', newVelocityCurve: 'classic_neuron_2layer' }
);
assert.equal(coh.config.velocityLayers, 2);
assert.ok(buildScheduleFromConfig(DEFAULT_AUTOSAMPLER_CONFIG).length > 0);

const tracker = new LiveMidiCaptureTracker(44100);
tracker.onNoteOn(60, 100, 64);
tracker.onNoteOff(60, 256);
const manifest = tracker.finalizeManifest(512, 'Oleada1E');
const wavWithAtem = embedManifestInWavBytes(
  new Uint8Array(encodePcm16Wav(new Float32Array(256), 44100)),
  manifest
);
const recovered = extractManifestFromWavBytes(wavWithAtem);
assert.equal(recovered?.name, 'Oleada1E');
assert.equal(recovered?.events.length, manifest.events.length);

assert.equal(extractAcousticInstrumentMotif(['Steinway_Grand_Piano_C4.wav'])?.instrument, 'Concert Grand Piano');
const prompt = buildAcousticArtworkPrompt({ modelName: 'Steinway Grand', style: 'cyberpunk' });
assert.ok(prompt.toLowerCase().includes('grand piano'));
const artResult = await generateModelArtwork({
  modelName: 'TestSynth',
  style: 'cyberpunk',
  provider: 'procedural',
});
assert.equal(artResult.success, true);
assert.equal(artResult.providerUsed, 'procedural');

console.log('  [OK] 2. UnifiedSpectralSurface, MidiAutoSampleSession & ModelArtworkGenerator verified headlessly');
console.log('=== ALL P2.3 OLEADA 1E MODULAR CHECKS PASSED ===');
