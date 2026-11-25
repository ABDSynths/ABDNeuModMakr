// Fase 38 — secciones 1–3 (part01) de Unified Continuous Spectral Surface.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import {
  assert,
  detectSurfaceTopology,
  extractModulationProfile,
  makeSyntheticSpectralModel,
  midiNoteToHz,
  resolveAdaptiveSurfaceResolution,
  runTest,
} from './kit.ts';
import type { AxionikRegion, AxionikSpectralModel } from './kit.ts';

export function runPart01(): void {
  // 1. Topology Detection: Tuned Percussive Bottles vs Unpitched Bottles vs Drum Map
  runTest('detectSurfaceTopology distinguishes tuned bottles/piano (melodic_surface) from chaotic bottles & drum kits (drum_kit_surface)', () => {
    // Case A: Tuned percussive bottles (C3, E3, G3, C4 — ascending F0 & consistent glass formant around Bark 10)
    const tunedRegions: AxionikRegion[] = [
      { id: 'r1', sampleRef: 'bottle_1.wav', lowKey: 48, highKey: 51, rootKey: 48, lowVel: 1, highVel: 127 },
      { id: 'r2', sampleRef: 'bottle_2.wav', lowKey: 52, highKey: 54, rootKey: 52, lowVel: 1, highVel: 127 },
      { id: 'r3', sampleRef: 'bottle_3.wav', lowKey: 55, highKey: 59, rootKey: 55, lowVel: 1, highVel: 127 },
      { id: 'r4', sampleRef: 'bottle_4.wav', lowKey: 60, highKey: 64, rootKey: 60, lowVel: 1, highVel: 127 },
    ];
    const tunedSpectrals: Record<string, AxionikSpectralModel> = {
      'bottle_1.wav': makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(48), formantPeakBark: 10 }),
      'bottle_2.wav': makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(52), formantPeakBark: 10 }),
      'bottle_3.wav': makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(55), formantPeakBark: 10 }),
      'bottle_4.wav': makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(60), formantPeakBark: 10 }),
    };

    const tunedResult = detectSurfaceTopology(
      tunedRegions,
      tunedSpectrals['bottle_1.wav'],
      tunedSpectrals,
      'Chromatic Percussion'
    );
    assert.equal(tunedResult.topology, 'melodic_surface');
    assert.ok(tunedResult.pitchMonotonicityScore >= 0.9, 'Tuned bottles must have high pitch monotonicity');

    // Case B: Collection of unpitched / random bottle strikes on adjacent keys (non-monotonic F0)
    const chaoticRegions: AxionikRegion[] = [
      { id: 'c1', sampleRef: 'glass_jug_low.wav', lowKey: 36, highKey: 36, rootKey: 36, lowVel: 1, highVel: 127 },
      { id: 'c2', sampleRef: 'cap_clink_high.wav', lowKey: 37, highKey: 37, rootKey: 37, lowVel: 1, highVel: 127 },
      { id: 'c3', sampleRef: 'bottle_neck_mid.wav', lowKey: 38, highKey: 38, rootKey: 38, lowVel: 1, highVel: 127 },
      { id: 'c4', sampleRef: 'crate_thud.wav', lowKey: 39, highKey: 39, rootKey: 39, lowVel: 1, highVel: 127 },
    ];
    const chaoticSpectrals: Record<string, AxionikSpectralModel> = {
      'glass_jug_low.wav': makeSyntheticSpectralModel({ f0Hz: 75, formantPeakBark: 3 }),
      'cap_clink_high.wav': makeSyntheticSpectralModel({ f0Hz: 2400, formantPeakBark: 19 }),
      'bottle_neck_mid.wav': makeSyntheticSpectralModel({ f0Hz: 310, formantPeakBark: 11 }),
      'crate_thud.wav': makeSyntheticSpectralModel({ f0Hz: 92, formantPeakBark: 4 }),
    };

    const chaoticResult = detectSurfaceTopology(
      chaoticRegions,
      chaoticSpectrals['glass_jug_low.wav'],
      chaoticSpectrals
    );
    assert.equal(
      chaoticResult.topology,
      'drum_kit_surface',
      'Non-monotonic collection of percussive objects must use drum_kit_surface so adjacent keys are not pitch-blended'
    );
  });

  // 2. Adaptive Resolution Sizing
  runTest('resolveAdaptiveSurfaceResolution scales from compact (32p) to ultra-hd (256p) based on harmonic density', () => {
    const simpleFlute = makeSyntheticSpectralModel({ f0Hz: 523.25, partialCount: 32, brightHarmonics: 10, frameCount: 16 });
    const compactRes = resolveAdaptiveSurfaceResolution([simpleFlute], { strategy: 'auto' });
    assert.equal(compactRes.tier, 'compact');
    assert.equal(compactRes.partialCount, 32);

    const deepGrandPiano = makeSyntheticSpectralModel({ f0Hz: 32.7, partialCount: 256, brightHarmonics: 180, frameCount: 64 });
    const ultraRes = resolveAdaptiveSurfaceResolution([deepGrandPiano], { strategy: 'auto' });
    assert.equal(ultraRes.tier, 'ultra-hd');
    assert.equal(ultraRes.partialCount, 256);

    const manualRes = resolveAdaptiveSurfaceResolution([simpleFlute], { strategy: 'manual', complexity: 8 });
    assert.equal(manualRes.tier, 'hd');
    assert.equal(manualRes.partialCount, 128);
  });

  // 3. Detuned Oscillators / Beating Modulation Preservation
  runTest('extractModulationProfile captures unison oscillator beating rate & depth without phase cancellation', () => {
    const detunedSaw = makeSyntheticSpectralModel({
      f0Hz: 220,
      partialCount: 64,
      frameCount: 48,
      brightHarmonics: 40,
      beatingRateHz: 2.5,
      beatingDepth: 0.35,
    });

    const mod = extractModulationProfile(detunedSaw.frames);
    assert.ok(mod.modulationDepth > 0.15, `Expected non-zero modulationDepth, got ${mod.modulationDepth}`);
    assert.ok(mod.modulationRateHz >= 1.5 && mod.modulationRateHz <= 4.0, `Expected ~2.5Hz rate, got ${mod.modulationRateHz}`);
    assert.ok(mod.estimatedDetuneCents > 0, 'Must estimate unison detune spread in cents');
  });
}
