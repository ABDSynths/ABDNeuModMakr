// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Re-exports del contrato compartido
//
// Único punto donde `core/types` refleja los tipos del paquete
// `@abdsynths/shared`. Los módulos de dominio importan de aquí, no del
// paquete directamente, para que el contrato vendor se audite en un sitio.
// ─────────────────────────────────────────────────────────

/**
 * Fase 7 — Acoustic Intelligence, Descriptors & Classic Enhanced DSP types.
 * Single source of truth lives in `@abdsynths/shared/dsp/acoustic-intelligence/types.ts`.
 */
export type {
  DspAlgorithmMode,
  AcousticDescriptors,
  AcousticClassificationResult,
  DspQualityScore,
} from '@abdsynths/shared/dsp/acoustic-intelligence/types.ts';

/** Sampler/extended-region contract (`ExtendedRegion`, articulation, envelopes, metadata). */
export type {
  LoopMode,
  OffMode,
  TriggerMode,
  CrossfadeCurve,
  EnvelopeSlopeCurve,
  SamplerPlayLogic,
  FilterSlopePoles,
  SampleLoopDescriptor,
  DahdsrEnvelope,
  PitchEnvelopeConfig,
  RegionFilterConfig,
  RegionLfoConfig,
  SynthArticulationConfig,
  CommonPlaybackDefaults,
  ExtendedRegion,
  Sf2PresetOption,
  CustomMetadataTag,
  ExtendedModelMetadata,
  AudioFilePayload,
  SamplerSessionLike,
  SfzIntrospectionReport,
} from '@abdsynths/shared/formats/sampler';

/**
 * Fase 13 — Auto-Loop Search & Seam Smoothing Algorithms.
 *
 * Fase 2: canonical contracts live in
 * `@abdsynths/shared/contracts/types/loopSlicer.ts` (SSOT).
 * Re-exported here so existing `../core/types.ts` imports keep working
 * with zero behaviour change. See the shared module for algorithm docs.
 */
export type {
  AutoLoopAlgorithm,
  AutoLoopOptions,
  AutoLoopResult,
} from '@abdsynths/shared/contracts/types/loopSlicer.ts';

/** Decoded PCM / AIFF introspection types produced by the format layer. */
export type {
  DecodedWav,
  WavFormatTag,
  AiffInstrumentInfo,
} from '@abdsynths/shared/formats/neuron';
