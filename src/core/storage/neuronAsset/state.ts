// ─────────────────────────────────────────────────────────
// NeuronAssetStore — estado write-through compartido por las capas
// ─────────────────────────────────────────────────────────

import {
  DEFAULT_IDB_OPEN_TIMEOUT_MS,
  type LegacyOriginalSampleRecord,
  type LegacyOriginalSlotBundle,
  type StoredTimeCapsuleRecord,
} from './types.ts';

/**
 * Caches en memoria + estado de la conexión IndexedDB de una instancia de
 * `NeuronAssetStore`. Las capas reciben este registro en lugar de tocar campos
 * privados de la clase.
 */
export interface NeuronAssetStoreState {
  readonly rawSources: Map<string, ArrayBuffer>;
  /** Maps a promoted sampleName (e.g. `Bass_MW24_96k.wav`) back to its original `01_raw_source` sampleName (`Bass.wav`) */
  readonly promotedToRawAlias: Map<string, string>;
  readonly legacySampleBinaries: Map<string, LegacyOriginalSampleRecord>;
  readonly legacySlotBundles: Map<number, LegacyOriginalSlotBundle>;
  readonly enhancedAudio: Map<string, ArrayBuffer>;
  readonly capsulesBySlot: Map<number, StoredTimeCapsuleRecord>;
  openTimeoutMs: number;
  idbDegraded: boolean;
  dbPromise: Promise<IDBDatabase | null> | null;
}

export function createAssetStoreState(options?: {
  openTimeoutMs?: number;
}): NeuronAssetStoreState {
  const raw = options?.openTimeoutMs;
  const openTimeoutMs =
    typeof raw === 'number' && Number.isFinite(raw) && raw > 0
      ? raw
      : DEFAULT_IDB_OPEN_TIMEOUT_MS;
  return {
    rawSources: new Map<string, ArrayBuffer>(),
    promotedToRawAlias: new Map<string, string>(),
    legacySampleBinaries: new Map<string, LegacyOriginalSampleRecord>(),
    legacySlotBundles: new Map<number, LegacyOriginalSlotBundle>(),
    enhancedAudio: new Map<string, ArrayBuffer>(),
    capsulesBySlot: new Map<number, StoredTimeCapsuleRecord>(),
    openTimeoutMs,
    idbDegraded: false,
    dbPromise: null,
  };
}
