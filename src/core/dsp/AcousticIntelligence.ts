// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Acoustic Intelligence & Classic Enhanced DSP
// Re-exported from @abdsynths/shared/dsp/acoustic-intelligence (SSOT).
// Excludes DspAlgorithmMode / Acoustic* / DspQualityScore types already
// re-exported by `core/types.ts` to keep `src/core/index.ts` collision-free.
// ─────────────────────────────────────────────────────────

export type {
  AudioInput,
  LabAcousticTakeKind,
  LabAcousticTakeClassification,
} from '@abdsynths/shared/dsp/acoustic-intelligence/AcousticIntelligence.ts';

export {
  toMonoChannel,
  hzToMidiAndCents,
  detectPitchYinMpm,
  extractAcousticDescriptors,
  classifyAcousticSample,
  classifyAcousticInstrument,
  applyEnhancedSpectralModel,
  computeDspQualityScore,
  classifyAcousticTakeForLab,
} from '@abdsynths/shared/dsp/acoustic-intelligence/AcousticIntelligence.ts';
