// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: resolución de rol (drums/melody/single)
// Resistente a colas de reverberación y ruido de sala.
// ─────────────────────────────────────────────────────────

import type { WizardTakeAnalysis } from './analysis.ts';
import type { WizardResolvedRole, WizardSliceRoleChoice } from './types.ts';

export function resolveWizardRole(
  roleChoice: WizardSliceRoleChoice,
  analysis: WizardTakeAnalysis
): WizardResolvedRole {
  if (roleChoice !== 'auto') {
    return roleChoice;
  }

  const { descriptors, acousticClass, takeClass, meaningfulEvents, distinctPitchCount } = analysis;
  const crestDb = analysis.autoDecisionMetrics.crestFactorDb;

  const isPercussiveCat =
    acousticClass.recommendedParameterSet === 8 ||
    acousticClass.detectedCategory === 'Drums & Perc' ||
    takeClass.kind === 'drums' ||
    descriptors.isPercussiveOrNoise ||
    (crestDb >= 14.5 && descriptors.sustainRatio < 0.32 && meaningfulEvents.length >= 2);

  const isSingleSustainedOrReverbTail =
    meaningfulEvents.length <= 1 ||
    (descriptors.sustainRatio >= 0.45 && descriptors.transientDensityHz < 1.8) ||
    (distinctPitchCount <= 1 &&
      descriptors.sustainRatio >= 0.34 &&
      descriptors.transientDensityHz < 2.4 &&
      !isPercussiveCat);

  if (isPercussiveCat && meaningfulEvents.length >= 2) {
    return 'drums';
  }
  if (isSingleSustainedOrReverbTail) {
    return 'single';
  }
  return 'melody';
}
