// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule (5 capas), linaje y AssetStore
// Fase 9: contenedor multi-formato, procedencia y diagnóstico IndexedDB.
// ─────────────────────────────────────────────────────────

import type { ModelSlot, Zone } from './primitives.ts';
import type {
  DspAlgorithmMode,
  ExtendedModelMetadata,
  ExtendedRegion,
  SynthArticulationConfig,
} from './shared.ts';
import type { ModelCoverArtwork, ProcessConfig } from './processConfig.ts';
import type { MasterWaveConfig } from './masterWave.ts';

/**
 * The 5 canonical layers inside a Time Capsule container (`.zip` / `.nmpack`):
 * - `01_raw_source`: Unaltered original WAV/AIFF samples + `native_map.json`
 * - `02_legacy_original`: Original untouched factory `MName`, `map.script`, `%06d.scape`, `%06d.sphere`
 * - `03_enhanced_audio`: Master Wave (`24-bit / 96.000 Hz`, Mono/Stereo/Quad Surround, expanded loops)
 * - `04_classic_enhanced`: `MName`, `map.script`, `%06d.scape`, `%06d.sphere` 100% compatible with Classic mode
 * - `05_extended_model`: High-resolution `.nmmodel` Float32 JSON + 2D extended map & articulation
 */
export type CapsuleLayerId =
  | '01_raw_source'
  | '02_legacy_original'
  | '03_enhanced_audio'
  | '04_classic_enhanced'
  | '05_extended_model';

export interface ProvenanceStep {
  timestamp: string;
  targetLayer: CapsuleLayerId;
  sourceLayer: CapsuleLayerId;
  algorithm: string;
  details: string;
}

export interface CapsuleLayerStats {
  layerId: CapsuleLayerId;
  present: boolean;
  fileCount: number;
  totalBytes: number;
  updatedAt?: string;
}

/**
 * Lineage metadata (`provenance.json`) preventing the "Photocopy Effect" (generation loss).
 * Any future re-processing always pulls from `primarySourceLayer` (`01_raw_source` if available,
 * otherwise `02_legacy_original` regenerated into `03_enhanced_audio`), never from `04_classic_enhanced`.
 */
export interface ModelProvenance {
  schemaVersion: '1.0';
  slot: ModelSlot;
  modelName: string;
  /** The purest primary origin layer available for zero-generation-loss re-processing */
  primarySourceLayer: '01_raw_source' | '02_legacy_original';
  /** Active source layer used to compute `04_classic_enhanced` and `05_extended_model` */
  activeAnalysisSourceLayer: '01_raw_source' | '02_legacy_original' | '03_enhanced_audio';
  presentLayers: CapsuleLayerId[];
  layerStats: Record<CapsuleLayerId, CapsuleLayerStats>;
  dspAlgorithm: DspAlgorithmMode;
  masterWavePromoted: boolean;
  reprocessCount: number;
  createdAt: string;
  updatedAt: string;
  history: ProvenanceStep[];
}

/**
 * Root `manifest.json` stored at the top of the Time Capsule container.
 */
export interface TimeCapsuleManifest {
  magic: 'NEURONMM_TIMECAPSULE';
  version: '1.0.0';
  createdAt: string;
  slot: ModelSlot;
  modelName: string;
  processConfig: ProcessConfig;
  zones: Zone[];
  extendedRegions: ExtendedRegion[];
  articulation: SynthArticulationConfig;
  detectedInstrumentCategory?: string;
  presentLayers: CapsuleLayerId[];
  /** Fase 14: True when `05_extended_model/cover.webp` is packaged inside the container */
  hasCoverArtwork?: boolean;
  coverArtworkMeta?: Omit<ModelCoverArtwork, 'webpDataUrl'>;
  extendedMetadata?: ExtendedModelMetadata;
}

/** Options for re-processing a model strictly from its purest origin layer (`01_raw_source` or `02_legacy_original`) */
export interface ReprocessPurestOptions {
  dspAlgorithm?: DspAlgorithmMode;
  promoteToMasterWave?: boolean;
  masterWaveConfig?: Partial<MasterWaveConfig>;
  complexity?: number;
  parameterSet?: number;
  forceRebuild?: boolean;
}

/** Diagnostics summary of the asynchronous `NeuronAssetStore` (`IndexedDB` + write-through cache) */
export interface AssetStoreDiagnostics {
  backend: 'indexeddb' | 'memory-fallback';
  rawSourceCount: number;
  rawSourceBytes: number;
  legacyOriginalCount: number;
  legacyOriginalBytes: number;
  enhancedAudioCount: number;
  enhancedAudioBytes: number;
  capsuleCount: number;
  totalBytes: number;
}
