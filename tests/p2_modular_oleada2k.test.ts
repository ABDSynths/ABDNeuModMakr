// P2.11 Oleada 2K — Frontera CoreService para el DSP de tomas (`core.takes`)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureNoisePrintFromRegion,
  reduceNoiseWithProfile,
} from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import { encodeWav16 } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import {
  classifyTake,
  computeNoiseProfile,
  computeVelocityLayers,
  createMidiAutoSampleManifest,
  dcBlock,
  detectSilenceRanges,
  extractTakeFeatures,
  midiNoteToStandardName,
  normalizePeak,
  normalizeRms,
  peakAmplitude,
  trimSilence,
} from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { WebAudioPipeline } from '../src/core/WebAudioPipeline.ts';
import type { CoreTakeDspBoundary } from '../src/core/CoreService.ts';
import { takeDsp } from '../src/ui/recorder/takeBoundary.ts';
import type { RecorderContext } from '../src/ui/recorder/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkUi(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkUi(full, out);
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

console.log('=== P2.11 Oleada 2K — CoreService take-DSP boundary ===');

// 1. Ningun modulo de src/ui importa el DSP de tomas por valor.
const VALUE_TAKE_IMPORT = /^\s*import\s+(?!type\b)[^;]*?\sfrom\s+['"]([^'"]*dsp\/take[^'"]*)['"]/gm;
const violations: string[] = [];
for (const file of walkUi(path.join(ROOT, 'src', 'ui'))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(VALUE_TAKE_IMPORT)) {
    violations.push(`${path.relative(ROOT, file).replace(/\\/g, '/')} -> ${match[1]}`);
  }
}
assert.deepEqual(violations, [], `UI modules still import take DSP directly:\n${violations.join('\n')}`);
console.log('  [OK] 1. zero direct take-DSP imports across src/ui/**');

// 2. La facade existe, es inmutable y cablea el DSP real (sin reimplementar).
const core = new WebAudioPipeline();
const facade = core.takes;
const expected: Record<string, unknown> = {
  encodeWav16,
  peakAmplitude,
  normalizePeak,
  normalizeRms,
  dcBlock,
  detectSilenceRanges,
  trimSilence,
  computeNoiseProfile,
  classifyTake,
  extractTakeFeatures,
  captureNoisePrintFromRegion,
  reduceNoiseWithProfile,
  createMidiAutoSampleManifest,
  midiNoteToStandardName,
  computeVelocityLayers,
};
assert.deepEqual(Object.keys(facade).sort(), Object.keys(expected).sort(), 'core.takes surface changed');
const wired = facade as unknown as Record<string, unknown>;
for (const [name, fn] of Object.entries(expected)) {
  assert.equal(wired[name], fn, `core.takes.${name} must be the real shared DSP function`);
}
assert.ok(Object.isFrozen(facade), 'core.takes must be frozen');
console.log(`  [OK] 2. core.takes wires ${Object.keys(expected).length} real DSP functions and stays frozen`);

// 3. Contrato funcional a traves de la facade.
const sr = 48000;
const tone = new Float32Array(4800);
for (let i = 0; i < tone.length; i++) tone[i] = 0.25 * Math.sin((2 * Math.PI * 220 * i) / sr);

const wav = facade.encodeWav16([tone], sr);
assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
assert.ok(wav.byteLength > 44);

const cleaned = facade.dcBlock(new Float32Array(48000).fill(0.5), sr);
const mean = cleaned.reduce((sum, v) => sum + v, 0) / cleaned.length;
assert.ok(Math.abs(mean) < 0.02, `dcBlock must remove the DC offset (mean ${mean.toFixed(4)})`);

const normalized = facade.normalizePeak(tone, -1);
const peakDb = 20 * Math.log10(facade.peakAmplitude(normalized));
assert.ok(Math.abs(peakDb + 1) < 0.1, `normalizePeak landed at ${peakDb.toFixed(2)} dBFS`);
assert.equal(facade.normalizeRms(tone, -16, 24).length, tone.length);

const padded = new Float32Array(48000);
padded.set(tone.subarray(0, 4800), 2400);
const silences = facade.detectSilenceRanges(padded, sr, { thresholdDb: -48, minSilenceMs: 40 });
assert.ok(silences.length >= 1, 'detectSilenceRanges must report the lead/tail silence');
const trimmed = facade.trimSilence(padded, sr, { thresholdDb: -48, minSilenceMs: 40 });
assert.ok(trimmed.leadingMs > 20 && trimmed.leadingMs < 120, `leading ${trimmed.leadingMs}`);
assert.ok(trimmed.trailingMs > 300, `trailing ${trimmed.trailingMs}`);

const floor = new Float32Array(2400);
for (let i = 0; i < floor.length; i++) floor[i] = i % 2 === 0 ? 0.002 : -0.002;
const profile = facade.captureNoisePrintFromRegion(floor, sr, { startFrame: 0, endFrame: 2400 });
assert.ok(Number.isFinite(profile.levelDbfs));
assert.equal(facade.computeNoiseProfile(floor, sr).spectrumBands.length, 16);
const reduced = facade.reduceNoiseWithProfile(padded, sr, profile, { reductionDb: 10, removeHum: true });
assert.equal(reduced.length, padded.length);

const feats = facade.extractTakeFeatures(tone, sr);
const cls = facade.classifyTake(feats);
assert.ok(['chromatic', 'drums', 'unknown'].includes(cls.kind));
assert.ok(cls.confidence >= 0 && cls.confidence <= 1);

assert.equal(facade.midiNoteToStandardName(60), 'C4');
assert.equal(facade.midiNoteToStandardName(40), 'E2');
const layers = facade.computeVelocityLayers({ layerCount: 2, curve: 'classic_neuron_2layer' });
assert.deepEqual(layers.map((layer) => layer.velocity), [60, 120]);
assert.equal(typeof facade.createMidiAutoSampleManifest, 'function');
console.log('  [OK] 3. encode, dc, normalize, silence, trim, noise print, denoise and classify run through the facade');

// 4. Accesor: falla en el borde si el shell no cableo la facade.
assert.throws(
  () => takeDsp({ state: { context: {} } } as unknown as RecorderContext),
  /take DSP boundary not wired/
);
const wiredCtx = { state: { context: { takes: facade } } } as unknown as RecorderContext;
assert.equal(takeDsp(wiredCtx), facade);
console.log('  [OK] 4. takeDsp resolves the facade and rejects an unwired context');

// 5. Cableado real: recorder y chopper reciben `core.takes` desde el bootstrap.
const bootstrap = fs.readFileSync(path.join(ROOT, 'src/app/bootstrap/wireModalsMedia.ts'), 'utf8');
assert.equal(
  (bootstrap.match(/takes: ctx\.core\.takes,/g) ?? []).length,
  2,
  'recorder and chopper contexts must both receive core.takes'
);
const chopperContext: CoreTakeDspBoundary = core.takes;
assert.equal(chopperContext, facade);
console.log('  [OK] 5. bootstrap wires core.takes into both the recorder and the chopper');
console.log('=== ALL P2.11 OLEADA 2K TAKE-DSP BOUNDARY CHECKS PASSED ===');
