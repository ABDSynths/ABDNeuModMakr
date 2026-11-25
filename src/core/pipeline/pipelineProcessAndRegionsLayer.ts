import { listSf2Presets as parseSf2PresetsList } from '../../formats/Sf2Parser.ts';
import type {
  AudioFilePayload,
  ExtendedRegion,
  ParameterSetInfo,
  PipelineChecklistSelection,
  ProcessConfig,
  ProcessProgress,
  ProcessSourcesInspection,
  Session,
  Sf2PresetOption,
  SynthArticulationConfig,
} from '../types.ts';
import { inspectProcessSources } from './configOps.ts';
import { updateExtendedRegionsBatch, type ExtendedRegionBatchPatch } from './extendedRegionBatchOps.ts';
import {
  addExtendedRegion,
  getArticulation,
  removeExtendedRegion,
  updateArticulation,
  updateExtendedRegion,
} from './extendedRegionOps.ts';
import {
  getExtendedRegions,
  importSf2Buffer,
  importSfzText,
} from './importOps.ts';
import { PARAMETER_SETS } from './parameterSets.ts';
import { WebAudioPipelineAudioLayer } from './pipelineAudioLayer.ts';
import { cancelProcess, getProcessProgress, startProcess } from './processOps.ts';

export class WebAudioPipelineProcessLayer extends WebAudioPipelineAudioLayer {
  public getParameterSets(): ParameterSetInfo[] {
    return PARAMETER_SETS;
  }

  public inspectProcessSources(): ProcessSourcesInspection {
    return inspectProcessSources(this.pipelineCtx());
  }

  public async startProcess(
    config: ProcessConfig,
    options?: { forceReanalyzeImported?: boolean; checklist?: PipelineChecklistSelection }
  ): Promise<void> {
    return startProcess(this.pipelineCtx(), config, options);
  }

  public async cancelProcess(): Promise<void> {
    return cancelProcess(this.pipelineCtx());
  }

  public getProcessProgress(): ProcessProgress | null {
    return getProcessProgress(this.pipelineCtx());
  }

  public listSf2Presets(buffer: ArrayBuffer): Sf2PresetOption[] {
    return parseSf2PresetsList(buffer);
  }

  public async importSf2Buffer(buffer: ArrayBuffer, presetIndex = 0): Promise<Session> {
    return importSf2Buffer(this.pipelineCtx(), buffer, presetIndex);
  }

  public async importSfzText(
    sfzText: string,
    sfzFileName: string,
    audioFiles: AudioFilePayload[],
    options?: {
      includeResolver?: (includePath: string, fromFile: string) => string | undefined;
      maxIncludeDepth?: number;
    }
  ): Promise<Session> {
    return importSfzText(this.pipelineCtx(), sfzText, sfzFileName, audioFiles, options);
  }

  public getExtendedRegions(): ExtendedRegion[] {
    return getExtendedRegions(this.pipelineCtx());
  }

  public async updateExtendedRegion(
    regionId: string,
    changes: Partial<ExtendedRegion>
  ): Promise<ExtendedRegion> {
    return updateExtendedRegion(this.pipelineCtx(), regionId, changes);
  }

  public updateExtendedRegionsBatch(
    patches: ReadonlyArray<ExtendedRegionBatchPatch>,
    historyLabel?: string
  ): ExtendedRegion[] {
    return updateExtendedRegionsBatch(this.pipelineCtx(), patches, historyLabel);
  }

  public async addExtendedRegion(
    partial?: Partial<ExtendedRegion>,
    anchorRegionId?: string
  ): Promise<ExtendedRegion> {
    return addExtendedRegion(this.pipelineCtx(), partial, anchorRegionId);
  }

  public async removeExtendedRegion(regionId: string): Promise<void> {
    return removeExtendedRegion(this.pipelineCtx(), regionId);
  }

  public getArticulation(): SynthArticulationConfig {
    return getArticulation(this.pipelineCtx());
  }

  public updateArticulation(changes: Partial<SynthArticulationConfig>): Session {
    return updateArticulation(this.pipelineCtx(), changes);
  }
}
