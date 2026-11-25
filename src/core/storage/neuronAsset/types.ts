// ─────────────────────────────────────────────────────────
// NeuronAssetStore — tipos y constantes de las capas persistidas
// ─────────────────────────────────────────────────────────

import type { ModelProvenance, TimeCapsuleManifest, Zone } from '../../types.ts';
import type { ZoneBinaryPair } from '../../dsp/PipelineRunner.ts';

export interface LegacyOriginalSampleRecord {
  sampleName: string;
  scapeBinary: Uint8Array;
  sphereBinary: Uint8Array;
  origParameterSet: number;
  complexity: number;
}

export interface LegacyOriginalSlotBundle {
  slot: number;
  name: string;
  zones: Zone[];
  mapScriptVersion?: {
    major: number;
    minor: number;
    build: number;
    lineEnding?: '\r\n' | '\n';
  };
  zoneBinaries: ZoneBinaryPair[];
}

export interface StoredTimeCapsuleRecord {
  slot: number;
  modelName: string;
  manifest: TimeCapsuleManifest;
  provenance: ModelProvenance;
  classicEnhancedBinaries: ZoneBinaryPair[];
  extendedModelJson: string;
  updatedAt: string;
}

export const DB_NAME = 'ABDNeuModMakr_TimeCapsuleDB';
export const DB_VERSION = 1;
export const DEFAULT_IDB_OPEN_TIMEOUT_MS = 3000;
export const STORE_RAW = 'raw_sources';
export const STORE_LEGACY = 'legacy_originals';
export const STORE_ENHANCED = 'enhanced_audio';
export const STORE_CAPSULES = 'model_capsules';
