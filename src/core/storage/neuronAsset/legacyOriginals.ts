// ─────────────────────────────────────────────────────────
// NeuronAssetStore — capa 02: binarios originales de fábrica
// ─────────────────────────────────────────────────────────

import { putIdb } from './idb.ts';
import { resolveRawSampleName } from './rawSources.ts';
import type { NeuronAssetStoreState } from './state.ts';
import {
  STORE_LEGACY,
  type LegacyOriginalSampleRecord,
  type LegacyOriginalSlotBundle,
} from './types.ts';

export function setLegacyOriginalSample(
  state: NeuronAssetStoreState,
  record: LegacyOriginalSampleRecord
): void {
  const cloned: LegacyOriginalSampleRecord = {
    ...record,
    scapeBinary: new Uint8Array(record.scapeBinary),
    sphereBinary: new Uint8Array(record.sphereBinary),
  };
  state.legacySampleBinaries.set(record.sampleName, cloned);
  void putIdb(state, STORE_LEGACY, `sample:${record.sampleName}`, cloned);
}

export function getLegacyOriginalSampleSync(
  state: NeuronAssetStoreState,
  sampleName: string
): LegacyOriginalSampleRecord | undefined {
  const rootName = resolveRawSampleName(state, sampleName);
  return (
    state.legacySampleBinaries.get(sampleName) ??
    state.legacySampleBinaries.get(rootName)
  );
}

export function setLegacyOriginalSlotBundle(
  state: NeuronAssetStoreState,
  bundle: LegacyOriginalSlotBundle
): void {
  const cloned: LegacyOriginalSlotBundle = {
    slot: bundle.slot,
    name: bundle.name,
    zones: structuredClone(bundle.zones),
    mapScriptVersion: bundle.mapScriptVersion
      ? { ...bundle.mapScriptVersion }
      : undefined,
    zoneBinaries: bundle.zoneBinaries.map((b) => ({
      scapeBinary: new Uint8Array(b.scapeBinary),
      sphereBinary: new Uint8Array(b.sphereBinary),
    })),
  };
  state.legacySlotBundles.set(bundle.slot, cloned);
  void putIdb(state, STORE_LEGACY, `slot:${bundle.slot}`, cloned);
}

export function getLegacyOriginalSlotBundleSync(
  state: NeuronAssetStoreState,
  slot: number
): LegacyOriginalSlotBundle | undefined {
  return state.legacySlotBundles.get(slot);
}
