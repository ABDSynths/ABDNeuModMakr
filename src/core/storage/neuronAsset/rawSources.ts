// ─────────────────────────────────────────────────────────
// NeuronAssetStore — capa 01: audio fuente sin alterar
// ─────────────────────────────────────────────────────────

import { putIdb } from './idb.ts';
import type { NeuronAssetStoreState } from './state.ts';
import { STORE_RAW } from './types.ts';

export function setRawSource(
  state: NeuronAssetStoreState,
  sampleName: string,
  buffer: ArrayBuffer
): void {
  const copy = buffer.slice(0);
  state.rawSources.set(sampleName, copy);
  void putIdb(state, STORE_RAW, sampleName, copy);
}

export async function saveRawSource(
  state: NeuronAssetStoreState,
  sampleName: string,
  buffer: ArrayBuffer
): Promise<void> {
  const copy = buffer.slice(0);
  state.rawSources.set(sampleName, copy);
  await putIdb(state, STORE_RAW, sampleName, copy);
}

export function linkPromotedToRawSource(
  state: NeuronAssetStoreState,
  promotedSampleName: string,
  rawSampleName: string
): void {
  const rootRaw = state.promotedToRawAlias.get(rawSampleName) ?? rawSampleName;
  state.promotedToRawAlias.set(promotedSampleName, rootRaw);
}

export function resolveRawSampleName(
  state: NeuronAssetStoreState,
  sampleName: string
): string {
  return state.promotedToRawAlias.get(sampleName) ?? sampleName;
}

export function getRawSourceSync(
  state: NeuronAssetStoreState,
  sampleName: string
): ArrayBuffer | undefined {
  const rootName = resolveRawSampleName(state, sampleName);
  return state.rawSources.get(rootName);
}

export async function loadRawSource(
  state: NeuronAssetStoreState,
  sampleName: string
): Promise<ArrayBuffer | undefined> {
  return getRawSourceSync(state, sampleName);
}

export function getAllRawSourcesSync(
  state: NeuronAssetStoreState
): Map<string, ArrayBuffer> {
  return new Map(state.rawSources);
}

export function hasRawSource(
  state: NeuronAssetStoreState,
  sampleName: string
): boolean {
  const rootName = resolveRawSampleName(state, sampleName);
  return state.rawSources.has(rootName);
}
