// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — P2.1 DRY Shared Modules & Vendor Integrity Suite
// Guards thin @abdsynths/shared shims, unified AcousticIntelligence,
// escape/ssrf fixes, FLAG_ICONS consumption & clean vendorSync rules.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLAG_ICONS } from '@abdsynths/shared/components/icons.js';
import { FftEngine } from '../src/core/dsp/FftEngine.ts';
import { clusterTraces } from '../src/core/dsp/LayerClustering.ts';
import { evaluateGridIndicator, SpectralModelData } from '../src/core/dsp/GridIndicator.ts';
import { SpectralAnalyzer } from '../src/core/dsp/SpectralAnalyzer.ts';
import { classifyInstrumentAndParameterSet } from '../src/core/dsp/instrumentNameHints.ts';
import {
  applyEnhancedSpectralModel,
  classifyAcousticInstrument,
  classifyAcousticSample,
  classifyAcousticTakeForLab,
  computeDspQualityScore,
  extractAcousticDescriptors,
} from '../src/core/dsp/AcousticIntelligence.ts';
import { resynthesizeModelToPcm } from '../src/core/dsp/ScapeSphereGenerator.ts';
import { assertSafeLoopbackHttpUrl } from '../src/core/security/ssrf.ts';
import { escAttr, escHtml } from '../src/ui/escape.ts';
import { ICONS } from '../src/ui/icons.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

console.log('=== P2.1 DRY @abdsynths/shared & Vendor Integrity Suite ===');

// 1. All 8 deduplicated modules must be thin re-exports (< 35 lines) pointing to @abdsynths/shared
const shims = [
  'src/core/dsp/FftEngine.ts',
  'src/core/dsp/LayerClustering.ts',
  'src/core/dsp/GridIndicator.ts',
  'src/core/dsp/SpectralAnalyzer.ts',
  'src/core/dsp/instrumentNameHints.ts',
  'src/core/dsp/AcousticIntelligence.ts',
  'src/core/security/ssrf.ts',
  'src/ui/escape.ts',
];
for (const rel of shims) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const lineCount = src.split(/\r?\n/).length;
  assert.ok(lineCount < 35, `${rel} must be a thin re-export (<35 lines), got ${lineCount}`);
  assert.ok(src.includes('@abdsynths/shared/'), `${rel} must import/export from @abdsynths/shared/`);
}
console.log('  [OK] P2.1.1 All 8 src/ modules are thin re-exports pointing to @abdsynths/shared');

// 2. Zero relative vendor/@abdsynths imports across src/**/*.ts
const srcTsFiles = walkFiles(path.join(ROOT, 'src')).filter((f) => f.endsWith('.ts'));
for (const file of srcTsFiles) {
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(
    !/from\s+['"][^'"]*vendor\/@abdsynths/.test(text),
    `Relative vendor/@abdsynths import found in ${path.relative(ROOT, file)}`
  );
}
console.log('  [OK] P2.1.2 Zero relative vendor/@abdsynths imports in src/**/*.ts');

// 3. ICONS consumes FLAG_ICONS from @abdsynths/shared/components/icons.js with no hardcoded dev path
const iconsSrc = fs.readFileSync(path.join(ROOT, 'src/ui/icons.ts'), 'utf8');
assert.ok(!/D:\\desarrollos/i.test(iconsSrc), 'icons.ts must not contain hardcoded dev paths');
assert.equal(ICONS.flagEs, FLAG_ICONS.es, 'ICONS.flagEs must come from FLAG_ICONS');
assert.equal(ICONS.flagEn, FLAG_ICONS.en, 'ICONS.flagEn must come from FLAG_ICONS');
console.log('  [OK] P2.1.3 ICONS.flagEs / flagEn consume FLAG_ICONS from @abdsynths/shared/components/icons.js');

// 4. Unified ssrf.ts & escape.ts preserve IPv6 loopback and single-quote escaping
assert.equal(assertSafeLoopbackHttpUrl('http://[::1]:11434'), 'http://[::1]:11434');
assert.throws(() => assertSafeLoopbackHttpUrl('http://10.0.0.5:11434'), /Only 127\.0\.0\.1 or localhost/);
assert.throws(() => assertSafeLoopbackHttpUrl('http://127.0.0.1:9099'), /not in allowed/);
assert.equal(escHtml("A & \"B\" 'C' <x>"), 'A &amp; &quot;B&quot; &#39;C&#39; &lt;x&gt;');
assert.equal(escAttr(null), '');
assert.equal(escHtml(undefined), '');
console.log('  [OK] P2.1.4 Unified ssrf.ts (IPv6 ::1) & escape.ts (&#39;) contracts verified');

// 5. Functional check of FftEngine, SpectralAnalyzer, GridIndicator, LayerClustering, nameHints
const sr = 44100;
const sine220 = new Float32Array(sr);
for (let i = 0; i < sr; i++) {
  sine220[i] = 0.6 * Math.sin((2 * Math.PI * 220 * i) / sr);
}
const fft = new FftEngine(10);
const fftBuf = new Float32Array(2048);
fftBuf.set(sine220.subarray(0, 1024));
fft.performFrequencyOnlyForwardTransform(fftBuf);
assert.ok(fftBuf[5] > 0);
const analyzer = new SpectralAnalyzer();
const detectedF0 = analyzer.detectPitch(sine220, sr);
assert.ok(Math.abs(detectedF0 - 220) < 3, `Expected ~220Hz, got ${detectedF0}`);
const ind = evaluateGridIndicator({ detectedHz: 220, residualCents: 2.0, observations: 12 });
assert.equal(ind.band, 'green');
const emptyClust = clusterTraces(new Float32Array([0.8, 0.7, 0.1, 0.05]), 2, 2);
assert.ok(emptyClust.layerCount >= 1);
// Neuron 5 = Piano etc. (IDs 0..9 inmutables, tabla CATEGORY_0_9)
assert.equal(classifyInstrumentAndParameterSet('Grand Piano').parameterSet, 5);
assert.equal(classifyInstrumentAndParameterSet('Synth Bass').parameterSet, 3);
assert.equal(classifyInstrumentAndParameterSet('Glockenspiel').parameterSet, 2);
console.log('  [OK] P2.1.5 NeuronAnalysis & instrumentNameHints functional checks passed');

// 6. Unified AcousticIntelligence supports both ABDAudioLab 2-arg and ABDNeuModMakr 4-arg workflows
const perc = new Float32Array(Math.round(sr * 0.2));
for (let i = 0; i < perc.length; i++) {
  perc[i] = (Math.random() * 2 - 1) * Math.exp((-i / sr) * 50);
}
const percDesc = extractAcousticDescriptors(perc, sr);
assert.equal(percDesc.isPercussiveOrNoise, true);
const percCls = classifyAcousticInstrument(percDesc);
assert.equal(percCls.detectedCategory, 'Drums & Percussion Kit');
assert.equal(percCls.recommendedParameterSet, 8);
assert.equal(classifyAcousticTakeForLab(new Float32Array(1024), sr).kind, 'silence-or-noise');

const richDesc = extractAcousticDescriptors(sine220, sr, analyzer, 220);
assert.equal(richDesc.detectedMidiNote, 57);
assert.equal(richDesc.isPercussiveOrNoise, false);
assert.equal(classifyAcousticSample(richDesc, 'cello_solo.wav').recommendedParameterSet, 1);
assert.equal(classifyAcousticSample(sine220, sr, 'acoustic_guitar.wav').recommendedParameterSet, 3);

const legacyModel = analyzer.analyzeTemporal(sine220, sr, 220, 8);
const enhModel = applyEnhancedSpectralModel(legacyModel, richDesc);
const q = computeDspQualityScore(
  sine220,
  resynthesizeModelToPcm(legacyModel, 0.3, sr, 220),
  resynthesizeModelToPcm(enhModel, 0.3, sr, 220),
  legacyModel instanceof SpectralModelData ? legacyModel : new SpectralModelData(),
  enhModel,
  'enhanced',
  analyzer.lastGridResidualCents()
);
assert.ok(q.overallScore >= 40);
console.log('  [OK] P2.1.6 Unified AcousticIntelligence (2-arg & 4-arg + Enhanced DSP) passed');

// 7. vendorSync.js excludes __pycache__ / *.pyc / *.pyo and vendor/ contains zero Python cache artifacts
const syncSrc = fs.readFileSync(path.join(ROOT, 'scripts/vendorSync.js'), 'utf8');
assert.ok(syncSrc.includes('__pycache__'), 'vendorSync.js must exclude __pycache__');
assert.ok(syncSrc.includes('.pyc'), 'vendorSync.js must exclude .pyc');
assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(syncSrc), 'vendorSync.js must not contain emojis');

const vendorFiles = walkFiles(path.join(ROOT, 'vendor/@abdsynths/shared'));
const pyCacheFiles = vendorFiles.filter((f) => /__pycache__|\.pyc$|\.pyo$/i.test(f));
assert.equal(
  pyCacheFiles.length,
  0,
  `vendor/@abdsynths/shared must not contain __pycache__ or .pyc/.pyo files: ${pyCacheFiles.join(', ')}`
);
assert.ok(
  fs.existsSync(path.join(ROOT, 'vendor/@abdsynths/shared/Code/DiagnosticProbe/WebUI/DiagnosticProbeI18n.js')),
  'vendor/@abdsynths/shared must include DiagnosticProbe/WebUI/DiagnosticProbeI18n.js imported by shared components'
);
console.log('  [OK] P2.1.7 vendorSync.js hardening & clean vendor/@abdsynths/shared verified');
console.log('=== ALL P2.1 DRY & VENDOR CHECKS PASSED ===');
