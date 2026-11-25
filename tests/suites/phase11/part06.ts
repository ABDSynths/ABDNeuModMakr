// ── Phase 11 suite / part06 — 11.12 shapers/IA y 11.13 modos canónicos ──

import {
  AXIONIK_CLASSIC_ENGINE_PROFILE,
  AXIONIK_CLASSIC_ENHANCED_ENGINE_PROFILE,
  AXIONIK_EXPANDED_ENGINE_PROFILE,
  AXIONIK_EXPANDED_V1_ENGINE_PROFILE,
  AXIONIK_PLUS_ENGINE_PROFILE,
  validateModelFormatForMode,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import {
  buildAxionikExpandedModel,
  deriveResonatorShapersFromDescriptors,
  preflightExpandedModelForAxionik,
} from '../../../src/core/expandedModelWriter.ts';
import { webNeuralEngine } from '../../../src/core/ai/WebNeuralEngine.ts';
import { assert, makeBaseInput, makeRegion } from './kit.ts';

export async function runPart06(): Promise<void> {
  // 11.12 Moldeadores de materia sónica (`shapers`) deterministas + IA (`WebNeuralEngine`).
  {
    const shapers = deriveResonatorShapersFromDescriptors({
      detectedF0Hz: 220,
      detectedMidiNote: 57,
      detectedCentOffset: 0,
      harmonicity: 0.9,
      isPercussiveOrNoise: false,
      attackTimeMs: 18,
      logAttackTime: -1.74,
      spectralCentroidHz: 2400,
      spectralFlatness: 0.08,
      inharmonicityStiffness: 0.00045,
    });
    assert(
      shapers.inharmonicityB === 0.00045 &&
        typeof shapers.entropyRoughness === 'number' &&
        typeof shapers.hfRollOffDbPerOct === 'number',
      '11.12 deterministic shapers must map inharmonicityB, entropyRoughness, and hfRollOffDbPerOct'
    );

    const sr = 48000;
    const synthPcm = new Float32Array(4096);
    for (let i = 0; i < synthPcm.length; i++) {
      const t = i / sr;
      synthPcm[i] =
        0.6 * Math.sin(2 * Math.PI * 220 * t) +
        0.25 * Math.sin(2 * Math.PI * 440 * t) +
        0.1 * Math.sin(2 * Math.PI * 660 * t);
    }
    const neuralMatter = await webNeuralEngine.estimateResonatorMatter(
      synthPcm,
      sr,
      220
    );
    assert(
      neuralMatter.formantEnvelopeDb.length === 24 &&
        neuralMatter.residualBandsDb.length === 24 &&
        typeof neuralMatter.shapers.parity === 'number',
      '11.12 WebNeuralEngine.estimateResonatorMatter must return 24-Bark formants, DDSP residual, and shapers'
    );
    console.log(
      '  [OK] 11.12 deterministic and WebNeuralEngine Resonator v2 shapers & DDSP envelopes verified'
    );
  }

  // 11.13 Tres modos canónicos (`classic`, `plus`, `expanded`), Drag & Drop por modo y adaptación espacial dual.
  {
    assert(
      AXIONIK_CLASSIC_ENGINE_PROFILE.generation === 'classic' &&
        AXIONIK_PLUS_ENGINE_PROFILE.generation === 'plus' &&
        AXIONIK_EXPANDED_ENGINE_PROFILE.generation === 'expanded' &&
        AXIONIK_CLASSIC_ENHANCED_ENGINE_PROFILE.generation === 'plus' &&
        AXIONIK_EXPANDED_V1_ENGINE_PROFILE.generation === 'expanded',
      '11.13 canonical 3-mode profiles (classic, plus, expanded) must be exported from ABDShared'
    );
    assert(
      validateModelFormatForMode('classic', 'classic').allowed &&
        validateModelFormatForMode('plus', 'plus').allowed &&
        validateModelFormatForMode('expanded', 'expanded').allowed &&
        !validateModelFormatForMode('classic', 'expanded').allowed &&
        !validateModelFormatForMode('plus', 'expanded').allowed &&
        !validateModelFormatForMode('expanded', 'classic').allowed &&
        !validateModelFormatForMode('expanded', 'plus').allowed,
      '11.13 each mode/Resynator must admit only its own model format and reject all others'
    );
    const classicDocOnExpanded = preflightExpandedModelForAxionik(
      buildAxionikExpandedModel(makeBaseInput({ engineMin: 'classic' })),
      AXIONIK_EXPANDED_ENGINE_PROFILE
    );
    assert(
      !classicDocOnExpanded.ok &&
        classicDocOnExpanded.errors.some((e) =>
          e.startsWith('mode-format-mismatch')
        ),
      '11.13 expanded engine must reject a classic-targeted document with mode-format-mismatch'
    );
    const quadDoc = buildAxionikExpandedModel(
      makeBaseInput({
        regions: [makeRegion({ numChannels: 4 })],
      })
    );
    const stereoHostReport = preflightExpandedModelForAxionik(
      quadDoc,
      AXIONIK_EXPANDED_ENGINE_PROFILE
    );
    assert(
      stereoHostReport.ok &&
        stereoHostReport.adaptations.some((a) =>
          a.includes(
            'spatial-downmix: render 4.0 Scape/Sphere via stereo Pseudo-Surround'
          )
        ),
      '11.13 Quad 4.0 model on stereo/WASM host must succeed with explicit Pseudo-Surround adaptation'
    );
    const discreteQuadReport = preflightExpandedModelForAxionik(quadDoc, {
      ...AXIONIK_EXPANDED_ENGINE_PROFILE,
      spatialOutputMode: 'discrete-quad',
    });
    assert(
      discreteQuadReport.ok &&
        !discreteQuadReport.adaptations.some((a) =>
          a.includes('spatial-downmix')
        ),
      '11.13 Quad 4.0 model on discrete-quad bus renders natively without downmix adaptation'
    );
    console.log(
      '  [OK] 11.13 3 canonical modes (classic, plus, expanded), strict Drag & Drop format rule, and dual Surround/Pseudo-Surround verified'
    );
  }
}
