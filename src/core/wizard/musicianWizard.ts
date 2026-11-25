// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 35.5: Musician Guided 4-Step Wizard Core
//
// Public barrel. Implementation lives in `src/core/wizard/engine/*` (Oleada 2E).
//
// Pure, zero-DOM pipeline & defaults for the 4-step musician wizard:
//   Step 1: Material (Record / Import raw audio OR import pre-mapped bank)
//   Step 2: Limpiar (Trim silence with zero-crossing snap, DC block,
//           Noise Print spectral gate, Peak normalization)
//   Step 3: Cortar y mapear ("¿batería o melodía?" with "detectar solo"
//           by default via AcousticIntelligence cat-0..9 + TakeDsp)
//   Step 4: Generar y exportar (Simplified ProcessPanel + 35.2 Destination Cards)
//
// Zero new DSP: strictly composes existing engines (TakeDsp, NoiseReductionDsp,
// LoopEditorTools, AudioSlicerEngine, AcousticIntelligence, SpectralAnalyzer,
// WavDecoder).
// ─────────────────────────────────────────────────────────

export { MUSICIAN_WIZARD_DEFAULTS } from './engine/defaults.ts';
export { inspectWizardMaterialFilename } from './engine/materialInspection.ts';
export { runWizardCleanStep } from './engine/cleanStep.ts';
export { runWizardSliceAndMapStep } from './engine/sliceMapStep.ts';
export {
  describeWorkingModeForMusician,
  sanitizeClassicModelName,
} from './engine/naming.ts';
export type {
  MusicianWizardDefaults,
  MusicianWizardStep,
  WizardAutoDecisionMetrics,
  WizardCleanOptions,
  WizardCleanResult,
  WizardMaterialInspection,
  WizardMaterialKind,
  WizardResolvedRole,
  WizardSliceAndMapOptions,
  WizardSliceAndMapResult,
  WizardSliceRoleChoice,
} from './engine/types.ts';
