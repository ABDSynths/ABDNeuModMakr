// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: Paso 3 (Cortar y mapear)
//
// - `roleChoice === 'auto'` ("Detectar solo"): combina AcousticIntelligence
//   (cat 0..9) + TakeDsp + filtrado de eventos reales para decidir entre
//   'drums' | 'melody' | 'single'.
// - Aplica los defaults de músico: zc-snap, 2 capas Classic y cobertura 0..127.
// ─────────────────────────────────────────────────────────

import { MUSICIAN_WIZARD_DEFAULTS } from './defaults.ts';
import { analyzeWizardTake } from './analysis.ts';
import { resolveWizardRole } from './roleDecision.ts';
import { buildSingleRegionMapping } from './mappingSingle.ts';
import { buildMultiSliceMapping } from './mappingMulti.ts';
import { buildAutoDecisionReasonEs, buildRoleLabel } from './resultLabels.ts';
import type { WizardSliceAndMapOptions, WizardSliceAndMapResult } from './types.ts';

/** Nombre base saneado para las muestras generadas (máx. 24 caracteres). */
function buildSampleBaseName(sourceName: string | undefined): string {
  return (
    (sourceName || 'wizard_take')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 24) || 'wizard_take'
  );
}

export function runWizardSliceAndMapStep(
  pcm: Float32Array,
  sampleRate: number,
  options: WizardSliceAndMapOptions = {}
): WizardSliceAndMapResult {
  const sr = Math.max(8000, Math.round(sampleRate || 44100));
  const roleChoice = options.roleChoice ?? MUSICIAN_WIZARD_DEFAULTS.defaultRoleChoice;
  const sensitivity = options.sensitivity ?? 70;
  const snapZeroCrossing =
    options.snapZeroCrossing ?? MUSICIAN_WIZARD_DEFAULTS.snapZeroCrossing;
  const classicTwoVelocityLayers =
    options.classicTwoVelocityLayers ?? MUSICIAN_WIZARD_DEFAULTS.classicTwoVelocityLayers;
  const velSplit = Math.max(
    2,
    Math.min(127, options.classicVelSplit ?? MUSICIAN_WIZARD_DEFAULTS.classicVelSplit)
  );
  const autoExtendKeybed =
    options.autoExtendKeybed ?? MUSICIAN_WIZARD_DEFAULTS.autoExtendKeybed;
  const baseName = buildSampleBaseName(options.sourceName);

  // 1. AcousticIntelligence (cat 0..9) + TakeDsp + real-event filtering
  const analysis = analyzeWizardTake(
    pcm,
    sr,
    sensitivity,
    snapZeroCrossing,
    options.sourceName || ''
  );

  // 2. Resolve Role ('drums' | 'melody' | 'single') with reverb/room-noise resilience
  const resolvedRole = resolveWizardRole(roleChoice, analysis);

  const autoRootKey = Math.max(0, Math.min(127, analysis.descriptors.detectedMidiNote || 60));
  const hasRootOverride =
    typeof options.singleRootKeyOverride === 'number' &&
    Number.isFinite(options.singleRootKeyOverride);
  const effectiveSingleRootKey = hasRootOverride
    ? Math.max(0, Math.min(127, Math.round(options.singleRootKeyOverride!)))
    : autoRootKey;

  const mapping =
    resolvedRole === 'single'
      ? buildSingleRegionMapping({
          pcm,
          sr,
          rootKey: effectiveSingleRootKey,
          autoExtendKeybed,
          snapZeroCrossing,
          classicTwoVelocityLayers,
          velSplit,
          baseName,
          detune: hasRootOverride ? 0 : analysis.descriptors.detectedCentOffset || 0,
          hasRootOverride,
          detectedF0Hz: analysis.descriptors.detectedF0Hz,
        })
      : buildMultiSliceMapping({
          pcm,
          sr,
          isDrums: resolvedRole === 'drums',
          autoExtendKeybed,
          snapZeroCrossing,
          classicTwoVelocityLayers,
          velSplit,
          baseName,
          sensitivity,
        });

  const suggestedParameterSet =
    resolvedRole === 'drums' ? 8 : analysis.acousticClass.recommendedParameterSet;
  const detectedCategory =
    resolvedRole === 'drums' ? 'Drums & Perc' : analysis.acousticClass.detectedCategory;

  const roleLabel = buildRoleLabel({
    resolvedRole,
    sliceCount: mapping.slices.length,
    detectedCategory,
    suggestedParameterSet,
    hasRootOverride,
    effectiveRootKey: effectiveSingleRootKey,
    detectedF0Hz: analysis.descriptors.detectedF0Hz,
  });

  return {
    roleChoice,
    resolvedRole,
    roleLabelEs: roleLabel.label,
    roleExplanationEs: roleLabel.explanation,
    autoDecisionReasonEs: buildAutoDecisionReasonEs(
      roleChoice,
      resolvedRole,
      analysis.autoDecisionMetrics
    ),
    autoDecisionMetrics: analysis.autoDecisionMetrics,
    detectedCategory,
    suggestedParameterSet,
    classificationConfidence: analysis.acousticClass.confidence,
    classificationRationale: analysis.acousticClass.rationale,
    detectedRootKey: autoRootKey,
    effectiveRootKey: resolvedRole === 'single' ? effectiveSingleRootKey : autoRootKey,
    detectedF0Hz: analysis.descriptors.detectedF0Hz,
    sliceCount: mapping.slices.length,
    classicZones: mapping.classicZones,
    extendedRegions: mapping.extendedRegions,
    audioBuffers: mapping.audioBuffers,
    slices: mapping.slices,
  };
}
