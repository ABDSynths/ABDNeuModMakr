import type { DecodedWav } from '../dsp/WavDecoder.ts';
import type {
  GeneratedModel,
  HistoryState,
  MidiNote,
  ProcessConfig,
  Session,
  Zone,
} from '../types.ts';
import type { ZoneRibbonWaveformsData } from '../waveforms.ts';
import {
  loadAxionikModel,
  type LoadAxionikModelOptions,
  type LoadAxionikModelResult,
} from './axionikLoadOps.ts';
import { updateProcessConfig } from './configOps.ts';
import {
  importAudioFiles,
  importModelFiles,
  importSamplesFromFolder,
  loadBankModel,
} from './importOps.ts';
import {
  replaceSessionInstrument,
  type ReplaceSessionInstrumentInput,
} from './instrumentReplaceOps.ts';
import { WebAudioPipelineBase } from './pipelineBase.ts';
import {
  getLoadedSampleNames,
  getSampleBuffer,
  registerSampleBuffer,
} from './sampleBufferOps.ts';
import { getZoneRibbonWaveforms } from './sampleInspectOps.ts';
import {
  exportSessionJson,
  getHistoryState,
  getSession,
  loadSession,
  loadSessionFromJson,
  newSession,
  pruneOrphanBuffers,
  redo,
  saveSession,
  undo,
} from './sessionHistoryOps.ts';
import {
  addZone,
  autoRepairCoverage,
  removeZone,
  resetZonesToSingle,
  updateZone,
  validateCoverage,
} from './zoneOps.ts';

export class WebAudioPipelineSessionLayer extends WebAudioPipelineBase {
  public async newSession(name = 'Untitled'): Promise<Session> {
    return newSession(this.pipelineCtx(), name);
  }

  public async loadSession(idOrJson: string): Promise<Session> {
    return loadSession(this.pipelineCtx(), idOrJson);
  }

  public async saveSession(_session: Session): Promise<void> {
    return saveSession(this.pipelineCtx(), _session);
  }

  public exportSessionJson(): string {
    return exportSessionJson(this.pipelineCtx());
  }

  public async loadSessionFromJson(jsonText: string): Promise<Session> {
    return loadSessionFromJson(this.pipelineCtx(), jsonText);
  }

  public pruneOrphanBuffers(): { removedCount: number; freedBytesEstimate: number } {
    return pruneOrphanBuffers(this.pipelineCtx());
  }

  public getSession(): Session | null {
    return getSession(this.pipelineCtx());
  }

  public replaceSessionInstrument(input: ReplaceSessionInstrumentInput): Session {
    return replaceSessionInstrument(this.pipelineCtx(), input);
  }

  public getHistoryState(): HistoryState {
    return getHistoryState(this.pipelineCtx());
  }

  public undo(): Session | null {
    return undo(this.pipelineCtx());
  }

  public redo(): Session | null {
    return redo(this.pipelineCtx());
  }

  public updateProcessConfig(changes: Partial<ProcessConfig>): Session {
    return updateProcessConfig(this.pipelineCtx(), changes);
  }

  public resetZonesToSingle(): Session {
    return resetZonesToSingle(this.pipelineCtx());
  }

  public autoRepairCoverage(): Session {
    return autoRepairCoverage(this.pipelineCtx());
  }

  public getZones(): Zone[] {
    return this.session?.zones ?? [];
  }

  public async addZone(rootKey: MidiNote, samplePath?: string | null): Promise<Zone> {
    return addZone(this.pipelineCtx(), rootKey, samplePath);
  }

  public async updateZone(zoneId: string, changes: Partial<Zone>): Promise<Zone> {
    return updateZone(this.pipelineCtx(), zoneId, changes);
  }

  public async removeZone(zoneId: string): Promise<void> {
    return removeZone(this.pipelineCtx(), zoneId);
  }

  public validateCoverage(): string[] {
    return validateCoverage(this.pipelineCtx());
  }

  public registerSampleBuffer(
    sampleName: string,
    wavBuffer: ArrayBuffer,
    options?: {
      isPromotedEnhanced?: boolean;
      rawSourceName?: string;
      isResynthesizedFromLegacy?: boolean;
    }
  ): DecodedWav {
    return registerSampleBuffer(this.pipelineCtx(), sampleName, wavBuffer, options);
  }

  public getSampleBuffer(sampleName: string): ArrayBuffer | undefined {
    return getSampleBuffer(this.pipelineCtx(), sampleName);
  }

  public getZoneRibbonWaveforms(zoneId: string): ZoneRibbonWaveformsData {
    return getZoneRibbonWaveforms(this.pipelineCtx(), zoneId);
  }

  public getLoadedSampleNames(): string[] {
    return getLoadedSampleNames(this.pipelineCtx());
  }

  public async importSamplesFromFolder(_folderPath: string): Promise<Zone[]> {
    return importSamplesFromFolder(this.pipelineCtx(), _folderPath);
  }

  public async importAudioFiles(
    files: { name: string; buffer: ArrayBuffer }[],
    mode: 'samples' | 'by-name' = 'samples'
  ): Promise<Zone[]> {
    return importAudioFiles(this.pipelineCtx(), files, mode);
  }

  public async importModelFiles(
    files: { name: string; buffer: ArrayBuffer }[]
  ): Promise<GeneratedModel> {
    return importModelFiles(this.pipelineCtx(), files);
  }

  public async loadBankModel(slot: number): Promise<Session> {
    return loadBankModel(this.pipelineCtx(), slot);
  }

  public async loadAxionikModel(
    options: LoadAxionikModelOptions
  ): Promise<LoadAxionikModelResult> {
    return loadAxionikModel(this.pipelineCtx(), options);
  }
}
