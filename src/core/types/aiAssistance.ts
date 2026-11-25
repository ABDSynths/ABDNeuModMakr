// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Asistencia IA modular y pasos del pipeline
// (matriz DSP / IA / bypass por etapa + ledger por muestra).
// ─────────────────────────────────────────────────────────

/**
 * Modular AI Assistance vs. Algorithmic DSP Engine options for each pipeline stage:
 *   - 'dsp': 100% deterministic local DSP in pure TypeScript/WebAudio (fast, bit-perfect, zero latency).
 *   - 'ai': Neural model assistance via Local Companion Bridge (AudioSR, Demucs, Outpainting, etc.).
 *   - 'manual' or 'bypass': Keep original sample, manual user parameters, or bypass processing.
 */
export type MasterWaveMethod = 'dsp' | 'ai' | 'bypass';
export type SeparationMethod = 'dsp' | 'ai' | 'bypass';
export type LoopExpansionMethod = 'dsp' | 'ai' | 'manual';
export type ClassifierMethod = 'dsp' | 'ai' | 'manual';
export type DenoiseMethod = 'dsp' | 'ai' | 'bypass';
export type PitchAndSlicerMethod = 'dsp' | 'ai' | 'bypass';
export type DeEsserMethod = 'dsp' | 'ai' | 'bypass';
export type CoverArtworkMethod = 'procedural' | 'local-ai' | 'cloud-ai' | 'bypass';

export interface AiAssistanceConfig {
  /** Master switch for AI assistance. If false, entire engine runs 100% deterministic DSP */
  enabled: boolean;
  /** 1. Master Wave 24b/96kHz: 'dsp' (Sinc polyphase + BWE) vs 'ai' (AudioSR) vs 'bypass' (Original) */
  masterWave: MasterWaveMethod;
  /** 2. Scape vs Sphere Separation: 'dsp' (HPSS median) vs 'ai' (HTDemucs) vs 'bypass' (Direct 1:1) */
  separation: SeparationMethod;
  /** 3. Sustained Loop Expansion: 'dsp' (NCC Zero-Crossing) vs 'ai' (MusicGen Outpainting) vs 'manual' (User points) */
  loopExpansion: LoopExpansionMethod;
  /** 4. Timbre & Parameter Set: 'dsp' (Spectral centroid heuristic) vs 'ai' (Neural classifier / LLM) vs 'manual' (Manual 0..9) */
  classifier: ClassifierMethod;
  /** 5. Denoise & Audio Restoration: 'dsp' (Multiband gate) vs 'ai' (DeepFilterNet 3) vs 'bypass' (Raw) */
  denoise: DenoiseMethod;
  /** 6. F0 Pitch & Vocal/Transient Slicer: 'dsp' (YIN/MPM + OpenVPI) vs 'ai' (Basic Pitch + Whisper-tiny) vs 'bypass' */
  pitchAndSlicer?: PitchAndSlicerMethod;
  /** 7. De-Esser & Harshness Suppression: 'dsp' (Dynamic split-band) vs 'ai' (DeepFilter Spectral De-Harsh) vs 'bypass' */
  deEsser?: DeEsserMethod;
  /** 8. Cover Artwork & Semantic Prompting: 'procedural' (DSP Spectrogram) vs 'local-ai' (SD-Turbo GPU) vs 'cloud-ai' (BYOK Imagen/DALL-E/FLUX) vs 'bypass' */
  coverArtwork?: CoverArtworkMethod;
}

export const DEFAULT_AI_ASSISTANCE_CONFIG: AiAssistanceConfig = {
  enabled: false,
  masterWave: 'dsp',
  separation: 'dsp',
  loopExpansion: 'dsp',
  classifier: 'dsp',
  denoise: 'dsp',
  pitchAndSlicer: 'dsp',
  deEsser: 'dsp',
  coverArtwork: 'procedural',
};

/**
 * Per-sample ledger tracking which pre-DSP / restoration steps have already been applied
 * to avoid destructive double-processing unless explicitly forced by the user.
 */
export interface SampleProcessingFlags {
  reconstructedFromClassic?: boolean;
  stemSeparated?: boolean;
  silenceTrimmed?: boolean;
  deEssed?: boolean;
  denoised?: boolean;
  upsampledMasterWave?: boolean;
  normalized?: boolean;
  pitchDetected?: boolean;
  autoLooped?: boolean;
  updatedAt?: string;
}

export type PipelineStepId =
  | 'coverageMidi'
  | 'reconstructFromClassic'
  | 'sourceSeparation'
  | 'trimSilence'
  | 'deEsser'
  | 'denoise'
  | 'upsampleMasterWave'
  | 'normalize'
  | 'pitchAndLoop'
  | 'acousticClassifier'
  | 'enhanceClassicModel'
  | 'compileClassicModel'
  | 'compileExtendedResinator2'
  | 'generateCoverArtwork'
  | 'packageTimeCapsule';

export interface PipelineChecklistSelection {
  steps: Record<PipelineStepId, boolean>;
  /** When true (default), samples that already carry the step flag in `sampleProcessingFlags` are skipped */
  skipAlreadyProcessedSamples: boolean;
  /** When true (default for Drum Maps), normalization preserves relative gain across kit pieces */
  normalizeGroupRelativeForDrums: boolean;
}
