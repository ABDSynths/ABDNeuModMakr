// ─────────────────────────────────────────────────────────
// NeuronAssetStore — hidratación de las caches desde IndexedDB
// ─────────────────────────────────────────────────────────

import { openDatabase, readAllEntries } from './idb.ts';
import type { NeuronAssetStoreState } from './state.ts';
import {
  STORE_CAPSULES,
  STORE_ENHANCED,
  STORE_LEGACY,
  STORE_RAW,
  type LegacyOriginalSampleRecord,
  type LegacyOriginalSlotBundle,
  type StoredTimeCapsuleRecord,
} from './types.ts';

/**
 * Hydrates the in-memory write-through caches from IndexedDB when running in a browser.
 */
export async function hydrateFromIndexedDb(
  state: NeuronAssetStoreState
): Promise<void> {
  const db = await openDatabase(state);
  if (!db) return;

  const [rawEntries, legacyEntries, enhancedEntries, capsuleEntries] = await Promise.all([
    readAllEntries<string, ArrayBuffer>(db, STORE_RAW),
    readAllEntries<string, LegacyOriginalSampleRecord | LegacyOriginalSlotBundle>(db, STORE_LEGACY),
    readAllEntries<string, ArrayBuffer>(db, STORE_ENHANCED),
    readAllEntries<number, StoredTimeCapsuleRecord>(db, STORE_CAPSULES),
  ]);

  for (const { key, value } of rawEntries) {
    if (typeof key === 'string' && value instanceof ArrayBuffer) {
      state.rawSources.set(key, value);
    }
  }
  for (const { key, value } of legacyEntries) {
    if (typeof key === 'string' && value && typeof value === 'object') {
      if (key.startsWith('sample:') && 'sampleName' in value) {
        state.legacySampleBinaries.set(value.sampleName, value as LegacyOriginalSampleRecord);
      } else if (key.startsWith('slot:') && 'slot' in value) {
        state.legacySlotBundles.set((value as LegacyOriginalSlotBundle).slot, value as LegacyOriginalSlotBundle);
      }
    }
  }
  for (const { key, value } of enhancedEntries) {
    if (typeof key === 'string' && value instanceof ArrayBuffer) {
      state.enhancedAudio.set(key, value);
    }
  }
  for (const { key, value } of capsuleEntries) {
    if (typeof key === 'number' && value && typeof value === 'object') {
      state.capsulesBySlot.set(key, value);
    }
  }
}
