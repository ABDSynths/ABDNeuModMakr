import type {
  AxionikAiStep,
  AxionikEngineCap,
  AxionikEngineGeneration,
  AxionikFilterBlock,
  AxionikFxBlock,
  AxionikHybridTransient,
  AxionikMorphSpace,
  AxionikResynatorV2,
  AxionikSurfaceTopology,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import type {
  AcousticDescriptors,
  DspQualityScore,
  ExtendedRegion,
  ProcessConfig,
  SynthArticulationConfig,
} from '../types.ts';

/** Capsule path of the v2 document inside `05_extended_model/`. */
export const EXPANDED_MODEL_V2_CAPSULE_PATH = '05_extended_model/axionik-expanded.json';

/**
 * Structural spectral source consumed by the writer. `SpectralModelData`
 * satisfies this interface; HD analysis (>64 partials) only changes the
 * array lengths — the writer is length-driven, never hardcoded.
 */
export interface ExpandedSpectralSource {
  readonly frameCount: number;
  readonly frameSpanHz: number;
  readonly gridFixed: boolean;
  ampsOf(frame: number): Float32Array;
  offsetsOf(frame: number): Float32Array;
  f0At(frame: number): number;
  isLayered(): boolean;
  readonly layerCount: number;
  numFramesOf(layer: number): number;
  ampsOfLayer(layer: number, frame: number): Float32Array;
  offsetsOfLayer(layer: number, frame: number): Float32Array;
  f0AtLayer(layer: number, frame: number): number;
  layerNameAt(layer: number): string;
  layerWeightAt(layer: number): number;
  frameWeightAt(layer: number, frame: number): number;
  /** Optional state-of-the-art extensions (Loris bandwidths, DDSP residual, Bark formants, phases, quad radiation). */
  timeSecAt?(frame: number): number;
  phasesOf?(frame: number): Float32Array;
  bandwidthsOf?(frame: number): Float32Array;
  residualBandsOf?(frame: number): Float32Array;
  formantEnvelopeOf?(frame: number): Float32Array;
  spatialQuadOf?(frame: number): [number, number, number, number];
  layerSpatialQuadAt?(layer: number): [number, number, number, number];
}

export interface ExpandedModelWriterInput {
  slot: number;
  modelName: string;
  expandedName?: string;
  processConfig: ProcessConfig;
  spectral: ExpandedSpectralSource;
  /**
   * Optional per-sample HD spectral sources keyed by `sampleRef` (basename) or full `sampleName`.
   * Eliminates the single-spectrum funnel so multi-sample instruments carry per-zone HD spectra.
   */
  spectralBySample?: Record<string, ExpandedSpectralSource>;
  regions: ExtendedRegion[];
  articulation?: SynthArticulationConfig;
  detectedInstrumentCategory?: string;
  qualityScore?: DspQualityScore;
  /** Optional acoustic descriptors used to derive physical/spectral Resonator shapers & transient splice. */
  acousticDescriptors?: AcousticDescriptors;
  /** Reference to the descriptor blob used for classification. */
  descriptorsRef?: string;
  /** Detached pitch trajectory, one entry per spectral frame. */
  pitchTrackHz?: number[];
  /** Detached global formant profile in semitones, one entry per frame. */
  formantProfileSt?: number[];
  morphSpace?: AxionikMorphSpace;
  latentRef?: { dims: number; codec: string; dataRef: string };
  /** Expanded v2 filter blocks appended after the mapped classic filter (Synth independent audio chain). */
  expandedFilters?: AxionikFilterBlock[];
  /** Expanded v2 master-effect chain (Synth independent audio chain). */
  expandedFx?: AxionikFxBlock[];
  resynators?: AxionikResynatorV2[];
  aiSteps?: AxionikAiStep[];
  /** True when a real PCM micro-transient attack rides the model. */
  hasHybridTransient?: boolean;
  /** Optional explicit hybrid transient splice config (applied to regions when `hasHybridTransient` is true). */
  defaultHybridTransient?: AxionikHybridTransient;
  /** Optional per-sample hybrid transient splice config keyed by `sampleRef`. */
  hybridTransientBySample?: Record<string, AxionikHybridTransient>;
  /** When true, deterministically populates Loris bandwidths, 24-Bark formant envelopes, DDSP residuals, and splice phases. */
  populateAdvancedSpectralExtensions?: boolean;
  /**
   * Fase 38: When true (default when `populateAdvancedSpectralExtensions` is true or multiple regions exist),
   * compiles the Unified Continuous Spectral Surface (`unifiedSurface`) covering the full Pitch × Velocity spectrum.
   */
  buildUnifiedSurface?: boolean;
  /** Optional topology override for `unifiedSurface` ('auto' | 'melodic_surface' | 'drum_kit_surface'). */
  surfaceTopologyOverride?: 'auto' | AxionikSurfaceTopology;
  /** Optional resolution strategy for `unifiedSurface` ('auto' by default, or 'manual' using `processConfig.complexity`). */
  surfaceResolutionStrategy?: 'auto' | 'manual';
  engineMin?: AxionikEngineGeneration;
  requiredCapsOverride?: AxionikEngineCap[];
  classicMapScriptRef?: string;
  classicScapeSphereRefs?: string[];
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function roundTo(v: number, decimals: number): number {
  if (!Number.isFinite(v)) return 0;
  const m = 10 ** decimals;
  return Math.round(v * m) / m;
}
