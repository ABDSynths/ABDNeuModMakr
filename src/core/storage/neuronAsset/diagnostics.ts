// ─────────────────────────────────────────────────────────
// NeuronAssetStore — reset de sesión, cuota y diagnósticos
// ─────────────────────────────────────────────────────────

import type { AssetStoreDiagnostics } from '../../types.ts';
import { clearIdbStore, isIndexedDbAvailable } from './idb.ts';
import type { NeuronAssetStoreState } from './state.ts';
import { STORE_CAPSULES, STORE_ENHANCED, STORE_LEGACY, STORE_RAW } from './types.ts';

// Fase 44.5 (honestidad): borra rawSources + promotedToRawAlias +
// legacySampleBinaries + enhancedAudio (memoria e IndexedDB RAW/ENHANCED).
// CONSERVA capsulesBySlot + legacySlotBundles (y sus stores IDB):
// newSession() mantiene Time Capsules pero pierde los binarios legacy
// resintetizados en memoria (no sobreviven a recarga).
export function clearSessionAudioLayers(state: NeuronAssetStoreState): void {
  state.rawSources.clear();
  state.promotedToRawAlias.clear();
  state.legacySampleBinaries.clear();
  state.enhancedAudio.clear();
  void clearIdbStore(state, STORE_RAW);
  void clearIdbStore(state, STORE_ENHANCED);
}

export async function clearAll(state: NeuronAssetStoreState): Promise<void> {
  state.rawSources.clear();
  state.promotedToRawAlias.clear();
  state.legacySampleBinaries.clear();
  state.legacySlotBundles.clear();
  state.enhancedAudio.clear();
  state.capsulesBySlot.clear();
  await Promise.all([
    clearIdbStore(state, STORE_RAW),
    clearIdbStore(state, STORE_LEGACY),
    clearIdbStore(state, STORE_ENHANCED),
    clearIdbStore(state, STORE_CAPSULES),
  ]);
}

/**
 * Queries navigator.storage.estimate() if available in browser context.
 * Returns usage in bytes, total quota in bytes, and percentage used (0..100).
 */
export async function getStorageEstimate(): Promise<{ usage: number; quota: number; percent: number } | null> {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      const usage = est.usage ?? 0;
      const quota = est.quota ?? 1;
      const percent = Math.min(100, Math.round((usage / quota) * 100));
      return { usage, quota, percent };
    } catch {
      return null;
    }
  }
  return null;
}

export function getDiagnostics(
  state: NeuronAssetStoreState
): AssetStoreDiagnostics {
  let rawSourceBytes = 0;
  for (const buf of state.rawSources.values()) {
    rawSourceBytes += buf.byteLength;
  }

  let legacyOriginalBytes = 0;
  for (const rec of state.legacySampleBinaries.values()) {
    legacyOriginalBytes +=
      rec.scapeBinary.byteLength + rec.sphereBinary.byteLength;
  }
  for (const bundle of state.legacySlotBundles.values()) {
    for (const pair of bundle.zoneBinaries) {
      legacyOriginalBytes +=
        pair.scapeBinary.byteLength + pair.sphereBinary.byteLength;
    }
  }

  let enhancedAudioBytes = 0;
  for (const buf of state.enhancedAudio.values()) {
    enhancedAudioBytes += buf.byteLength;
  }

  return {
    backend: isIndexedDbAvailable() && !state.idbDegraded ? 'indexeddb' : 'memory-fallback',
    rawSourceCount: state.rawSources.size,
    rawSourceBytes,
    legacyOriginalCount:
      state.legacySampleBinaries.size + state.legacySlotBundles.size,
    legacyOriginalBytes,
    enhancedAudioCount: state.enhancedAudio.size,
    enhancedAudioBytes,
    capsuleCount: state.capsulesBySlot.size,
    totalBytes: rawSourceBytes + legacyOriginalBytes + enhancedAudioBytes,
  };
}
