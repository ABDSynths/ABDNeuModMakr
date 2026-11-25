import { AudioPreviewService } from '../audioPreview.ts';
import { BankService } from '../bankService.ts';
import type { CoreEventListener } from '../CoreService.ts';
import { analyzeSingleZone, type PreservedSourceBinary } from '../dsp/PipelineRunner.ts';
import { SpectralAnalyzer } from '../dsp/SpectralAnalyzer.ts';
import { basename } from '../pathUtils.ts';
import { SessionHistory } from '../sessionHistory.ts';
import { NeuronAssetStore } from '../storage/NeuronAssetStore.ts';
import type { CoreEvent, MidiNote, ProcessProgress, Session, Zone } from '../types.ts';
import {
  createCoreImportBoundary,
  createCoreLoopToolsBoundary,
  createCoreMediaBoundary,
  createCoreSlicerBoundary,
  type CoreImportBoundary,
  type CoreLoopToolsBoundary,
  type CoreMediaBoundary,
  type CoreSlicerBoundary,
} from './coreBoundaryFacades.ts';
import { createCoreTakeDspBoundary, type CoreTakeDspBoundary } from './takeDspFacade.ts';
import { persistToLocalStorage, restoreFromLocalStorage } from './persistenceOps.ts';
import { terminateWorker } from './processOps.ts';
import { synthesizeZoneResynatorV2 } from './resynthOps.ts';
import { lookupSampleBuffer } from './sampleBufferOps.ts';
import { ensureZoneDemoBuffers } from './sampleInspectOps.ts';
import { pushHistory } from './sessionHistoryOps.ts';
import { inspectZoneSpectrum } from './spectralOps.ts';
import type { PipelineContext, SpectralCacheEntry } from './types.ts';

function computeAudioBufferHash(buf: ArrayBuffer, extraTag = ''): string {
  const bytes = new Uint8Array(buf);
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  const len = bytes.length;
  const step = Math.max(1, Math.floor(len / 512));
  for (let i = 0; i < len; i += step) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
    h2 = Math.imul(h2 ^ (bytes[i] + i), 0x01000193);
  }
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}_${len}_${extraTag}`;
}

export class WebAudioPipelineBase {
  protected session: Session | null = null;
  private readonly listeners: Set<CoreEventListener> = new Set();
  private readonly sampleBuffers: Map<string, ArrayBuffer> = new Map();
  private readonly importedSourceBinaries: Map<
    string,
    PreservedSourceBinary & { complexity: number }
  > = new Map();
  private readonly assetStore: NeuronAssetStore = new NeuronAssetStore();
  private readonly analyzer: SpectralAnalyzer = new SpectralAnalyzer();
  private readonly enhancedSourceHashes: Map<string, string> = new Map();

  private worker: Worker | null = null;
  private isRunning = false;
  private cancelFlag = false;
  private processProgress: ProcessProgress | null = null;
  private readonly spectralCache: Map<string, SpectralCacheEntry> = new Map();
  private readonly ribbonEnvelopeCache: Map<string, number[]> = new Map();
  private readonly history = new SessionHistory();

  private readonly preview: AudioPreviewService = new AudioPreviewService({
    getZone: (zoneId: string) => this.session?.zones.find((z) => z.id === zoneId),
    getFirstZone: () => this.session?.zones[0],
    getSampleBuffer: (name: string) => lookupSampleBuffer(this.pipelineCtx(), name),
    setSampleBuffer: (name: string, buffer: ArrayBuffer) => {
      this.sampleBuffers.set(name, buffer);
      if (name) {
        const base = basename(name) || undefined;
        if (base && base !== name) this.sampleBuffers.set(base, buffer);
      }
    },
    getResynthMono: (zoneId: string) => this.spectralCache.get(zoneId)?.resynthMono,
    getEnhancedMono: (zoneId: string) => this.spectralCache.get(zoneId)?.enhancedMono,
    getResynatorV2Stereo: async (zoneId: string, targetNote?: MidiNote) => {
      const targetBpm = this.session?.processConfig.unifiedSurfaceConfig?.tempoSync?.targetBpm;
      return synthesizeZoneResynatorV2(this.pipelineCtx(), zoneId, targetNote, 100, targetBpm);
    },
    ensureSpectrum: (zoneId: string) => {
      inspectZoneSpectrum(this.pipelineCtx(), zoneId);
    },
  });

  private readonly bank: BankService = new BankService({
    getSession: () => this.session,
    getSampleBuffer: (name: string) => this.sampleBuffers.get(name),
    getAssetStore: () => this.assetStore,
    hasImportedBinary: (name: string) => this.importedSourceBinaries.has(name),
    ensureDemoBuffers: (zones: Zone[]) => ensureZoneDemoBuffers(this.pipelineCtx(), zones),
    analyzeZone: (payload, cfg) => analyzeSingleZone(payload, cfg, this.analyzer),
    pushHistory: (label: string) => pushHistory(this.pipelineCtx(), label),
    emit: (event) => this.emit(event),
    setProcessProgress: (p: ProcessProgress) => {
      this.processProgress = p;
    },
  });

  public readonly media: CoreMediaBoundary = createCoreMediaBoundary();
  public readonly slicer: CoreSlicerBoundary = createCoreSlicerBoundary();
  public readonly loopTools: CoreLoopToolsBoundary = createCoreLoopToolsBoundary();
  public readonly importers: CoreImportBoundary = createCoreImportBoundary();
  public readonly takes: CoreTakeDspBoundary = createCoreTakeDspBoundary();

  public async init(): Promise<void> {
    await this.assetStore.hydrateFromIndexedDb();
    restoreFromLocalStorage(this.pipelineCtx());
  }

  public dispose(): void {
    this.preview.disposeAudio();
    terminateWorker(this.pipelineCtx());
    this.listeners.clear();
  }

  public on(listener: CoreEventListener): void {
    this.listeners.add(listener);
  }

  public off(listener: CoreEventListener): void {
    this.listeners.delete(listener);
  }

  protected emit(event: CoreEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Ignore listener errors to protect pipeline state
      }
    }
  }

  protected pipelineCtx(): PipelineContext {
    const self = this;
    return {
      state: {
        get session(): Session | null {
          return self.session;
        },
        set session(value: Session | null) {
          self.session = value;
        },
        history: this.history,
        sampleBuffers: this.sampleBuffers,
        importedSourceBinaries: this.importedSourceBinaries,
        assetStore: this.assetStore,
        bank: this.bank,
        analyzer: this.analyzer,
        preview: this.preview,
        enhancedSourceHashes: this.enhancedSourceHashes,
        spectralCache: this.spectralCache,
        ribbonEnvelopeCache: this.ribbonEnvelopeCache,
        get worker(): Worker | null {
          return self.worker;
        },
        set worker(value: Worker | null) {
          self.worker = value;
        },
        get isRunning(): boolean {
          return self.isRunning;
        },
        set isRunning(value: boolean) {
          self.isRunning = value;
        },
        get cancelFlag(): boolean {
          return self.cancelFlag;
        },
        set cancelFlag(value: boolean) {
          self.cancelFlag = value;
        },
        get processProgress(): ProcessProgress | null {
          return self.processProgress;
        },
        set processProgress(value: ProcessProgress | null) {
          self.processProgress = value;
        },
      },
      emit: (event) => this.emit(event),
      persistToLocalStorage: () => persistToLocalStorage(this.pipelineCtx()),
      ensureZoneDemoBuffers: (zones) => ensureZoneDemoBuffers(this.pipelineCtx(), zones),
      computeAudioBufferHash: (buf, extraTag) => computeAudioBufferHash(buf, extraTag),
    };
  }
}
