// ─────────────────────────────────────────────────────────
// NeuronAssetStore — capas 04/05: registros de Time Capsule
// ─────────────────────────────────────────────────────────

import { putIdb } from './idb.ts';
import type { NeuronAssetStoreState } from './state.ts';
import { STORE_CAPSULES, type StoredTimeCapsuleRecord } from './types.ts';

export function setCapsuleRecord(
  state: NeuronAssetStoreState,
  record: StoredTimeCapsuleRecord
): void {
  state.capsulesBySlot.set(record.slot, record);
  void putIdb(state, STORE_CAPSULES, record.slot, record);
}

export async function saveCapsuleRecord(
  state: NeuronAssetStoreState,
  record: StoredTimeCapsuleRecord
): Promise<void> {
  state.capsulesBySlot.set(record.slot, record);
  await putIdb(state, STORE_CAPSULES, record.slot, record);
}

export function getCapsuleRecordSync(
  state: NeuronAssetStoreState,
  slot: number
): StoredTimeCapsuleRecord | undefined {
  return state.capsulesBySlot.get(slot);
}

export async function loadCapsuleRecord(
  state: NeuronAssetStoreState,
  slot: number
): Promise<StoredTimeCapsuleRecord | undefined> {
  return state.capsulesBySlot.get(slot);
}
