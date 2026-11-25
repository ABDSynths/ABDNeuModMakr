// Fase 38 — secciones 4–5 (part02) de Unified Continuous Spectral Surface.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import {
  assert,
  buildAxionikExpandedModel,
  buildUnifiedSpectralSurface,
  evaluateUnifiedSpectralSurface,
  makeSyntheticSpectralModel,
  midiNoteToHz,
  runTest,
} from './kit.ts';
import type { AxionikRegion } from './kit.ts';

export function runPart02(): void {
  // 4. Slow Attack Shortening & Cut-Off Release Extension
  runTest('evaluateUnifiedSpectralSurface shortens slow pad attacks and extends cut-off releases naturally', () => {
    const slowPadModel = makeSyntheticSpectralModel({
      f0Hz: 261.63,
      partialCount: 64,
      frameCount: 40,
      brightHarmonics: 32,
      slowAttack: true,
    });
    const regions: AxionikRegion[] = [
      { id: 'pad_c4_soft', sampleRef: 'pad_soft.wav', lowKey: 48, highKey: 72, rootKey: 60, lowVel: 1, highVel: 64 },
      { id: 'pad_c4_loud', sampleRef: 'pad_loud.wav', lowKey: 48, highKey: 72, rootKey: 60, lowVel: 65, highVel: 127 },
    ];
    const surface = buildUnifiedSpectralSurface({
      regions,
      primarySpectral: slowPadModel,
      spectralBySample: {
        'pad_soft.wav': slowPadModel,
        'pad_loud.wav': slowPadModel,
      },
    });

    // Normal attack (attackShorten01 = 0) vs shortened instant attack (attackShorten01 = 1)
    const normalEval = evaluateUnifiedSpectralSurface(surface, {
      midiNote: 60,
      velocity: 90,
      attackShorten01: 0,
    });
    const instantEval = evaluateUnifiedSpectralSurface(surface, {
      midiNote: 60,
      velocity: 90,
      attackShorten01: 1.0,
      releaseExtendSec: 2.0,
    });

    assert.equal(normalEval.startFrameIndex, 0);
    assert.equal(
      instantEval.startFrameIndex,
      surface.canonicalAttackPeakFrame,
      'attackShorten01=1 must jump directly to canonicalAttackPeakFrame'
    );
    assert.ok(
      instantEval.frameCount > normalEval.frameCount,
      'releaseExtendSec=2.0 must synthesize additional decaying release frames'
    );
  });

  // 5. Single-file AxionikExpandedModel integration
  runTest('buildAxionikExpandedModel embeds unifiedSurface inside the single expanded model document', () => {
    const c3Model = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(48), partialCount: 64, frameCount: 24 });

    const expandedDoc = buildAxionikExpandedModel({
      slot: 0,
      modelName: 'UnifiedPno',
      processConfig: {
        modelNumber: 0,
        modelName: 'UnifiedPno',
        parameterSet: 0,
        complexity: 8,
        workingMode: 'extended',
      },
      spectral: {
        frameCount: c3Model.frameCount,
        frameSpanHz: 130.8,
        gridFixed: true,
        ampsOf: (f) => new Float32Array(c3Model.frames[f].amps),
        offsetsOf: (f) => new Float32Array(c3Model.frames[f].offsets),
        f0At: (f) => c3Model.frames[f].f0Hz ?? 130.8,
        isLayered: () => false,
        layerCount: 1,
        numFramesOf: () => c3Model.frameCount,
        ampsOfLayer: (_l, f) => new Float32Array(c3Model.frames[f].amps),
        offsetsOfLayer: (_l, f) => new Float32Array(c3Model.frames[f].offsets),
        f0AtLayer: (_l, f) => c3Model.frames[f].f0Hz ?? 130.8,
        layerNameAt: () => 'Base',
        layerWeightAt: () => 1,
        frameWeightAt: () => 1,
      },
      regions: [
        {
          id: 'r1',
          sampleName: 'pno_c3.wav',
          lowKey: 36,
          highKey: 54,
          rootKey: 48,
          lowVel: 1,
          highVel: 127,
          detune: 0,
          volume: 0,
          pan: 0,
          pitchKeytrack: 100,
          trigger: 'attack',
          keyFadeIn: 0,
          keyFadeOut: 0,
          velFadeIn: 0,
          velFadeOut: 0,
          fadeCurve: 'equal-power',
          loopMode: 'no_loop',
          loopStart: 0,
          loopEnd: 0,
          loopCrossfadeMs: 0,
          sampleRate: 44100,
          numChannels: 1,
          hasArticulationOverride: false,
        },
        {
          id: 'r2',
          sampleName: 'pno_c4.wav',
          lowKey: 55,
          highKey: 84,
          rootKey: 60,
          lowVel: 1,
          highVel: 127,
          detune: 0,
          volume: 0,
          pan: 0,
          pitchKeytrack: 100,
          trigger: 'attack',
          keyFadeIn: 0,
          keyFadeOut: 0,
          velFadeIn: 0,
          velFadeOut: 0,
          fadeCurve: 'equal-power',
          loopMode: 'no_loop',
          loopStart: 0,
          loopEnd: 0,
          loopCrossfadeMs: 0,
          sampleRate: 44100,
          numChannels: 1,
          hasArticulationOverride: false,
        },
      ],
      populateAdvancedSpectralExtensions: true,
      buildUnifiedSurface: true,
    });

    assert.ok(expandedDoc.unifiedSurface, 'Expanded model must include unifiedSurface');
    assert.equal(expandedDoc.unifiedSurface?.topology, 'melodic_surface');
    assert.equal(expandedDoc.unifiedSurface?.nodes.length, 2);
  });
}
