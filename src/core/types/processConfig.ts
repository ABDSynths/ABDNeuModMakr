// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Configuración de proceso y portada del modelo
// ─────────────────────────────────────────────────────────

import type { ModelSlot, TargetFormat, WorkingMode, KeyMappingMode } from './primitives.ts';
import type {
  CommonPlaybackDefaults,
  DspAlgorithmMode,
  ExtendedModelMetadata,
} from './shared.ts';
import type { MasterWaveConfig } from './masterWave.ts';
import type { AiAssistanceConfig } from './aiAssistance.ts';
import type { UnifiedSurfaceUiConfig } from './surface.ts';

export interface ProcessConfig {
  modelNumber: ModelSlot;     // 0..511
  modelName: string;          // max 11 characters (Classic Hartmann MName)
  expandedName?: string;      // Unrestricted full name for Extended Mode & ABDAxionikVS
  /** Fase 23: Hierarchical sub-library folder name (e.g. 'Default', 'Ambient Pads') */
  sublibrary?: string;
  /** Fase 23: Ordinal position index within the sub-library (1, 2, 3...) */
  sublibraryOrdinal?: number;
  complexity: number;         // 1..10, default 8
  parameterSet: number;       // 0..9
  targetFormat?: TargetFormat; // default 'dual'
  /**
   * Editing working mode:
   * - 'classic' (default): Canonical Hartmann MODELmaker v1.2 behavior (contiguous 0..127 columns, 2 velocity layers split at 64).
   * - 'extended': Free 2D Key x Velocity regions (N velocity layers, asymmetric ranges, crossfades, loops, keytrack, ADSR/Filter/LFO).
   * Can be toggled freely under any targetFormat ('dual', 'legacy-neuron', 'modern-neural').
   * When exporting to classic formats from extended mode, regions are automatically adapted via extendedAdapter.
   */
  workingMode?: WorkingMode;
  /**
   * Keyboard / Zone mapping visualization & assignment mode:
   * - 'chromatic' (default): Melodic / pitch scale (C-2..G8, note numbers & standard note names).
   * - 'drum': General MIDI Level 1 Drum Map (pieces named e.g. "Acoustic Snare (38 D1)", collision detection & drum selector).
   */
  keyMappingMode?: KeyMappingMode;
  /**
   * Fase 7 — Classic DSP Analysis Algorithm:
   * - 'legacy': Original 2001 NASAnalysis.dll spectral analysis.
   * - 'enhanced': HPSS transient/stationary separation, YIN/MPM + HPS pitch detection, and trajectory smoothing.
   */
  dspAlgorithm?: DspAlgorithmMode;
  /**
   * Fase 8 — Master Wave (24-bit / 96 kHz) & Short-Loop Expansion configuration.
   */
  masterWaveConfig?: MasterWaveConfig;
  /**
   * Model-wide Common Playback Defaults ("Zona Común") replicated to all regions without `hasPlaybackOverride`.
   */
  commonPlayback?: CommonPlaybackDefaults;
  /**
   * Fase 14 — Model Cover Artwork in `.webp` format (Exclusive to Extended Mode / Layer 05).
   * Never written into classic `.model` binaries so 2001 hardware compatibility stays 100% intact.
   */
  coverArtwork?: ModelCoverArtwork | null;
  /**
   * Modular AI Assistance vs. Deterministic DSP Engine configuration matrix.
   */
  aiConfig?: AiAssistanceConfig;
  /**
   * Extended Mode — Rich model metadata & custom tag/value attributes for AxionikDB / ABDAxionikVS.
   */
  extendedMetadata?: ExtendedModelMetadata;
  /**
   * Fase 39 — Unified Continuous Spectral Surface & Resinator Sonic Matter Lab configuration.
   */
  unifiedSurfaceConfig?: UnifiedSurfaceUiConfig;
}

/**
 * Fase 14 — Optimized `.webp` cover artwork metadata & data URL for Extended Mode models.
 */
export interface ModelCoverArtwork {
  /** Data URL (`data:image/webp;base64,...`) of the optimized `.webp` cover image */
  webpDataUrl: string;
  /** Width in pixels (e.g. 512) */
  width: number;
  /** Height in pixels (e.g. 512) */
  height: number;
  /** Encoded `.webp` binary size in bytes */
  byteLength: number;
  /** Original source filename before conversion */
  originalName?: string;
  /** ISO timestamp when cover was set */
  updatedAt: string;
}
