// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 9: NeuronAssetStore (IndexedDB + Write-Through Cache)
//
// Asynchronous IndexedDB persistence engine for heavy binary assets:
//   - 01_raw_source: Unaltered user/SF2/SFZ audio buffers (WAV/AIFF)
//   - 02_legacy_original: Untouched factory .model binaries (MName, map.script, .scape, .sphere)
//   - 03_enhanced_audio: 24-bit / 96.000 Hz Master Wave WAV buffers
//   - 04_classic_enhanced & 05_extended_model: Per-slot Time Capsule records & provenance
//
// Avoids the 5 MB localStorage quota while providing a synchronous write-through
// cache for zero-latency DSP/ZIP operations and automatic fallback in Node.js tests.
//
// Oleada 2Y: la clase queda como fachada; las capas viven en `./neuronAsset/`.
// ─────────────────────────────────────────────────────────

import type { AssetStoreDiagnostics } from '../types.ts';
import { clearAll, clearSessionAudioLayers, getDiagnostics, getStorageEstimate } from './neuronAsset/diagnostics.ts';
import * as capsules from './neuronAsset/capsules.ts';
import * as enhanced from './neuronAsset/enhancedAudio.ts';
import { hydrateFromIndexedDb as hydrate } from './neuronAsset/hydrate.ts';
import * as idb from './neuronAsset/idb.ts';
import * as legacy from './neuronAsset/legacyOriginals.ts';
import * as raw from './neuronAsset/rawSources.ts';
import { createAssetStoreState, type NeuronAssetStoreState } from './neuronAsset/state.ts';
import type {
  LegacyOriginalSampleRecord,
  LegacyOriginalSlotBundle,
  StoredTimeCapsuleRecord,
} from './neuronAsset/types.ts';

export type {
  LegacyOriginalSampleRecord,
  LegacyOriginalSlotBundle,
  StoredTimeCapsuleRecord,
} from './neuronAsset/types.ts';
export { DEFAULT_IDB_OPEN_TIMEOUT_MS } from './neuronAsset/types.ts';

export class NeuronAssetStore {
  private readonly state: NeuronAssetStoreState;

  constructor(options?: { openTimeoutMs?: number }) {
    this.state = createAssetStoreState(options);
  }

  public isIndexedDbAvailable(): boolean {
    return idb.isIndexedDbAvailable();
  }

  public async hydrateFromIndexedDb(): Promise<void> {
    await hydrate(this.state);
  }

  // ── Layer 01: Raw Source Audio (`01_raw_source`) ─────────

  public setRawSource(sampleName: string, buffer: ArrayBuffer): void {
    raw.setRawSource(this.state, sampleName, buffer);
  }

  public async saveRawSource(sampleName: string, buffer: ArrayBuffer): Promise<void> {
    await raw.saveRawSource(this.state, sampleName, buffer);
  }

  public linkPromotedToRawSource(promotedSampleName: string, rawSampleName: string): void {
    raw.linkPromotedToRawSource(this.state, promotedSampleName, rawSampleName);
  }

  public resolveRawSampleName(sampleName: string): string {
    return raw.resolveRawSampleName(this.state, sampleName);
  }

  public getRawSourceSync(sampleName: string): ArrayBuffer | undefined {
    return raw.getRawSourceSync(this.state, sampleName);
  }

  public async loadRawSource(sampleName: string): Promise<ArrayBuffer | undefined> {
    return raw.loadRawSource(this.state, sampleName);
  }

  public getAllRawSourcesSync(): Map<string, ArrayBuffer> {
    return raw.getAllRawSourcesSync(this.state);
  }

  public hasRawSource(sampleName: string): boolean {
    return raw.hasRawSource(this.state, sampleName);
  }

  // ── Layer 02: Legacy Original Binaries (`02_legacy_original`) ──

  public setLegacyOriginalSample(record: LegacyOriginalSampleRecord): void {
    legacy.setLegacyOriginalSample(this.state, record);
  }

  public getLegacyOriginalSampleSync(sampleName: string): LegacyOriginalSampleRecord | undefined {
    return legacy.getLegacyOriginalSampleSync(this.state, sampleName);
  }

  public setLegacyOriginalSlotBundle(bundle: LegacyOriginalSlotBundle): void {
    legacy.setLegacyOriginalSlotBundle(this.state, bundle);
  }

  public getLegacyOriginalSlotBundleSync(slot: number): LegacyOriginalSlotBundle | undefined {
    return legacy.getLegacyOriginalSlotBundleSync(this.state, slot);
  }

  // ── Layer 03: Enhanced Master Wave Audio (`03_enhanced_audio`) ──

  public setEnhancedAudio(sampleName: string, wav24Buffer: ArrayBuffer): void {
    enhanced.setEnhancedAudio(this.state, sampleName, wav24Buffer);
  }

  public async saveEnhancedAudio(sampleName: string, wav24Buffer: ArrayBuffer): Promise<void> {
    await enhanced.saveEnhancedAudio(this.state, sampleName, wav24Buffer);
  }

  public getEnhancedAudioSync(sampleName: string): ArrayBuffer | undefined {
    return enhanced.getEnhancedAudioSync(this.state, sampleName);
  }

  public getAllEnhancedAudioSync(): Map<string, ArrayBuffer> {
    return enhanced.getAllEnhancedAudioSync(this.state);
  }

  public hasEnhancedAudio(sampleName: string): boolean {
    return enhanced.hasEnhancedAudio(this.state, sampleName);
  }

  // ── Layers 04 & 05 + Full Time Capsule Records (`model_capsules`) ──

  public setCapsuleRecord(record: StoredTimeCapsuleRecord): void {
    capsules.setCapsuleRecord(this.state, record);
  }

  public async saveCapsuleRecord(record: StoredTimeCapsuleRecord): Promise<void> {
    await capsules.saveCapsuleRecord(this.state, record);
  }

  public getCapsuleRecordSync(slot: number): StoredTimeCapsuleRecord | undefined {
    return capsules.getCapsuleRecordSync(this.state, slot);
  }

  public async loadCapsuleRecord(slot: number): Promise<StoredTimeCapsuleRecord | undefined> {
    return capsules.loadCapsuleRecord(this.state, slot);
  }

  // ── Session Reset & Diagnostics ─────────────────────────

  public clearSessionAudioLayers(): void {
    clearSessionAudioLayers(this.state);
  }

  public async clearAll(): Promise<void> {
    await clearAll(this.state);
  }

  public async getStorageEstimate(): Promise<{ usage: number; quota: number; percent: number } | null> {
    return getStorageEstimate();
  }

  public getDiagnostics(): AssetStoreDiagnostics {
    return getDiagnostics(this.state);
  }
}
