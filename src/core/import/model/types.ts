import type { CoreEvent, Session, Zone } from '../../types.ts';
import type { PreservedSourceBinary } from '../../dsp/PipelineRunner.ts';
import type { DecodedWav } from '../../dsp/WavDecoder.ts';
import type { BankService } from '../../bankService.ts';
import type { BankSummary } from '../../types.ts';
import type { NeuronAssetStore } from '../../storage/NeuronAssetStore.ts';
import type { SpectralAnalyzer } from '../../dsp/SpectralAnalyzer.ts';

/**
 * P0.3 import guardrails: a single decoded sample is fully buffered in
 * memory (`decodeWav`), so cap per-file size; cap file count at the
 * maximum meaningful zone count (one single-note zone per MIDI key).
 * Re-exported as `WebAudioPipeline.MAX_IMPORT_*` for compatibility.
 */
export const MAX_IMPORT_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_IMPORT_FILES = 128;

/** Mutable pipeline state exposed to the import service (cf. `BankContext`). */
export interface AudioImportHost {
  getSession(): Session | null;
  ensureSession(name: string): Promise<Session>;
  pushHistory(label: string): void;
  markDirty(): void;
  registerSampleBuffer(
    sampleName: string,
    wavBuffer: ArrayBuffer,
    options?: {
      isPromotedEnhanced?: boolean;
      rawSourceName?: string;
      isResynthesizedFromLegacy?: boolean;
    }
  ): DecodedWav;
  detectPitch(channel: Float32Array, sampleRate: number): number;
  ensureZoneDemoBuffers(zones: Zone[]): void;
}

export interface ModelImportHost extends AudioImportHost {
  getSampleBuffer(name: string): ArrayBuffer | undefined;
  setSampleBuffer(name: string, buffer: ArrayBuffer): void;
  hasSampleBuffer(name: string): boolean;
  getAnalyzer(): SpectralAnalyzer;
  getAssetStore(): NeuronAssetStore;
  getBank(): BankService;
  getImportedBinaries(): Map<string, PreservedSourceBinary & { complexity: number }>;
  persist(): void;
  emit(event: CoreEvent): void;
  loadBank(): Promise<BankSummary>;
}
