// ─────────────────────────────────────────────────────────
// NeuronAssetStore — capa 03: Master Wave 24-bit / 96 kHz
// ─────────────────────────────────────────────────────────

import { putIdb } from './idb.ts';
import type { NeuronAssetStoreState } from './state.ts';
import { STORE_ENHANCED } from './types.ts';

export function setEnhancedAudio(
  state: NeuronAssetStoreState,
  sampleName: string,
  wav24Buffer: ArrayBuffer
): void {
  const copy = wav24Buffer.slice(0);
  state.enhancedAudio.set(sampleName, copy);
  void putIdb(state, STORE_ENHANCED, sampleName, copy);
}

export async function saveEnhancedAudio(
  state: NeuronAssetStoreState,
  sampleName: string,
  wav24Buffer: ArrayBuffer
): Promise<void> {
  const copy = wav24Buffer.slice(0);
  state.enhancedAudio.set(sampleName, copy);
  await putIdb(state, STORE_ENHANCED, sampleName, copy);
}

export function getEnhancedAudioSync(
  state: NeuronAssetStoreState,
  sampleName: string
): ArrayBuffer | undefined {
  return state.enhancedAudio.get(sampleName);
}

export function getAllEnhancedAudioSync(
  state: NeuronAssetStoreState
): Map<string, ArrayBuffer> {
  return new Map(state.enhancedAudio);
}

export function hasEnhancedAudio(
  state: NeuronAssetStoreState,
  sampleName: string
): boolean {
  return state.enhancedAudio.has(sampleName);
}
