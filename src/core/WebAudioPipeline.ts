// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — WebAudioPipeline (CoreService)
// Modularizado en cadena tipada bajo `./pipeline/*` (P2.3 Oleada 2C)
// ─────────────────────────────────────────────────────────

import type { CoreService } from './CoreService.ts';
import type { RawExportOptions, RawExportResult, RawSamplerPreflightReport } from './export/rawSamplerTypes.ts';
import { MAX_IMPORT_FILE_BYTES, MAX_IMPORT_FILES } from './import/modelImportService.ts';
import {
  buildModelZipBytes,
  clearGeneratedModels,
  convertAndSetModelCoverArtwork,
  createSublibrary,
  deleteSublibrary,
  exportModel,
  exportZoneAsAiff,
  importModel,
  listSublibraries,
  moveModelToSublibrary,
  reorderModelsInSublibrary,
  saveToAxionikDb,
  setBankPresets,
  setModelCoverArtwork,
} from './pipeline/bankOps.ts';
import { getModelProvenance, loadBank } from './pipeline/importOps.ts';
import {
  promoteAllZonesToMasterWave,
  promoteZoneToMasterWave,
  reprocessFromPurestSource,
} from './pipeline/masterWaveOps.ts';
import { WebAudioPipelineProcessLayer } from './pipeline/pipelineProcessAndRegionsLayer.ts';
import { autoDetectZonePitchAndParameterSet } from './pipeline/resynthOps.ts';
import { analyzeRawSamplerPreflight, exportRawSampler, getAssetStoreDiagnostics } from './pipeline/sampleInspectOps.ts';
import { getZoneSampleFormatInfo } from './pipeline/spectralOps.ts';
import type {
  AcousticClassificationResult,
  AssetStoreDiagnostics,
  BankSummary,
  GeneratedModel,
  MasterWaveConfig,
  MasterWaveResult,
  ModelCoverArtwork,
  ModelProvenance,
  ReprocessPurestOptions,
  Session,
  SublibraryInfo,
} from './types.ts';

export { PARAMETER_SETS } from './pipeline/parameterSets.ts';

export class WebAudioPipeline extends WebAudioPipelineProcessLayer implements CoreService {
  /** P0.3 import guardrails (values live in `core/import/modelImportService.ts`). */
  public static readonly MAX_IMPORT_FILE_BYTES = MAX_IMPORT_FILE_BYTES;
  public static readonly MAX_IMPORT_FILES = MAX_IMPORT_FILES;

  public autoDetectZonePitchAndParameterSet(zoneId?: string, applyToSession = true): AcousticClassificationResult {
    return autoDetectZonePitchAndParameterSet(this.pipelineCtx(), zoneId, applyToSession);
  }

  public getZoneSampleFormatInfo(zoneId?: string, regionId?: string): {
    sampleName: string;
    sampleRate: number;
    bitsPerSample: number;
    numChannels: number;
    durationSec: number;
    totalFrames?: number;
    byteSize?: number;
    loopStart: number;
    loopEnd: number;
  } | null {
    return getZoneSampleFormatInfo(this.pipelineCtx(), zoneId, regionId);
  }

  public async promoteZoneToMasterWave(
    zoneId?: string,
    config?: Partial<MasterWaveConfig>,
    options?: { forceRebuild?: boolean; preserveManualLoops?: boolean }
  ): Promise<MasterWaveResult | null> {
    return promoteZoneToMasterWave(this.pipelineCtx(), zoneId, config, options);
  }

  public async promoteAllZonesToMasterWave(
    config?: Partial<MasterWaveConfig>,
    options?: { forceRebuild?: boolean; preserveManualLoops?: boolean }
  ): Promise<MasterWaveResult[]> {
    return promoteAllZonesToMasterWave(this.pipelineCtx(), config, options);
  }

  public getAssetStoreDiagnostics(): AssetStoreDiagnostics {
    return getAssetStoreDiagnostics(this.pipelineCtx());
  }

  public getModelProvenance(slot?: number): ModelProvenance | null {
    return getModelProvenance(this.pipelineCtx(), slot);
  }

  public async reprocessFromPurestSource(options?: ReprocessPurestOptions): Promise<ModelProvenance> {
    return reprocessFromPurestSource(this.pipelineCtx(), options);
  }

  public setBankPresets(presets: BankSummary['presets']): void {
    setBankPresets(this.pipelineCtx(), presets);
  }

  public async clearGeneratedModels(): Promise<void> {
    return clearGeneratedModels(this.pipelineCtx());
  }

  public async loadBank(): Promise<BankSummary> {
    return loadBank(this.pipelineCtx());
  }

  public buildModelZipBytes(slot: number): Uint8Array {
    return buildModelZipBytes(this.pipelineCtx(), slot);
  }

  public async exportModel(slot: number, targetPath: string): Promise<void> {
    return exportModel(this.pipelineCtx(), slot, targetPath);
  }

  public async saveToAxionikDb(options?: {
    customSlug?: string;
    customName?: string;
    saveAs?: boolean;
    sublibrary?: string;
    sublibraryOrdinal?: number;
  }): Promise<{ slug: string; path: string; isBridge: boolean; count: number; sublibrary: string }> {
    return saveToAxionikDb(this.pipelineCtx(), options);
  }

  public async listSublibraries(): Promise<SublibraryInfo[]> {
    return listSublibraries(this.pipelineCtx());
  }

  public async createSublibrary(name: string, description?: string, order?: number): Promise<SublibraryInfo> {
    return createSublibrary(this.pipelineCtx(), name, description, order);
  }

  public async deleteSublibrary(name: string): Promise<void> {
    return deleteSublibrary(this.pipelineCtx(), name);
  }

  public async moveModelToSublibrary(slugOrSlot: string | number, targetSublibrary: string): Promise<void> {
    return moveModelToSublibrary(this.pipelineCtx(), slugOrSlot, targetSublibrary);
  }

  public async reorderModelsInSublibrary(sublibrary: string, orderedSlugsOrSlots: Array<string | number>): Promise<void> {
    return reorderModelsInSublibrary(this.pipelineCtx(), sublibrary, orderedSlugsOrSlots);
  }

  public exportZoneAsAiff(zoneId: string): { filename: string; bytes: Uint8Array } {
    return exportZoneAsAiff(this.pipelineCtx(), zoneId);
  }

  public async importModel(_sourcePath: string, slot: number): Promise<GeneratedModel> {
    return importModel(this.pipelineCtx(), _sourcePath, slot);
  }

  public setModelCoverArtwork(artwork: ModelCoverArtwork | null): Session {
    return setModelCoverArtwork(this.pipelineCtx(), artwork);
  }

  public async convertAndSetModelCoverArtwork(
    input: File | Blob | ArrayBuffer | Uint8Array,
    originalName?: string
  ): Promise<ModelCoverArtwork> {
    return convertAndSetModelCoverArtwork(this.pipelineCtx(), input, originalName);
  }

  public analyzeRawSamplerPreflight(options: RawExportOptions): RawSamplerPreflightReport {
    return analyzeRawSamplerPreflight(this.pipelineCtx(), options);
  }

  public exportRawSampler(options: RawExportOptions): Promise<RawExportResult> {
    return exportRawSampler(this.pipelineCtx(), options);
  }
}
