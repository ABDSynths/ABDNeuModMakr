import type { PolyNoteOnOptions } from '../audioPreview.ts';
import type {
  DahdsrEnvelope,
  MidiNote,
  ProcessConfig,
  UnifiedSurfaceUiConfig,
  ZoneAnalysisSummary,
  ZoneLoopEditorData,
  ZoneSpectralInspection,
} from '../types.ts';
import {
  auditionLoop,
  auditionPcm,
  auditionRow,
  auditionSample,
  auditionZoneComparison,
  getAudioSampleRate,
  getRealtimeSpectrum,
  getZoneLoopEditorData,
  playPolyNoteOn,
  releasePolyNote,
  stopAudition,
  updateLiveLoopPoints,
} from './loopEditorOps.ts';
import { WebAudioPipelineSessionLayer } from './pipelineSessionZonesLayer.ts';
import {
  synthesizeNeutralLabResynatorV2,
  type NeutralLabSynthesisResult,
} from './resynatorLabOps.ts';
import { synthesizeZoneResynatorV2 } from './resynthOps.ts';
import { analyzeZoneImmediate, inspectZoneSpectrum } from './spectralOps.ts';

export class WebAudioPipelineAudioLayer extends WebAudioPipelineSessionLayer {
  public analyzeZoneImmediate(zoneId: string): ZoneAnalysisSummary {
    return analyzeZoneImmediate(this.pipelineCtx(), zoneId);
  }

  public inspectZoneSpectrum(zoneId: string): ZoneSpectralInspection {
    return inspectZoneSpectrum(this.pipelineCtx(), zoneId);
  }

  public synthesizeZoneResynatorV2(
    zoneId: string,
    targetNote?: MidiNote,
    velocity = 100,
    hostBpm?: number
  ): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number } | undefined> {
    return synthesizeZoneResynatorV2(this.pipelineCtx(), zoneId, targetNote, velocity, hostBpm);
  }

  public synthesizeNeutralLabResynatorV2(
    surfCfg: UnifiedSurfaceUiConfig,
    opts: { midiNote: number; velocity: number; hostBpm: number; sampleRate?: number }
  ): Promise<NeutralLabSynthesisResult> {
    const baseConfig: ProcessConfig = this.session?.processConfig ?? {
      modelNumber: 0,
      modelName: 'NeutralLab',
      expandedName: 'Neutral Lab',
      complexity: 8,
      parameterSet: 0,
      targetFormat: 'dual',
    };
    return synthesizeNeutralLabResynatorV2(baseConfig, surfCfg, {
      ...opts,
      sampleRate: opts.sampleRate ?? this.getAudioSampleRate(),
    });
  }

  public async auditionSample(samplePath: string, rootKey: MidiNote = 60): Promise<void> {
    return auditionSample(this.pipelineCtx(), samplePath, rootKey);
  }

  public async auditionZoneComparison(
    zoneId: string,
    mode: 'original' | 'resynthesis' | 'enhanced' | 'resynator_v2',
    targetNote?: MidiNote,
    sampleOverride?: { sampleName: string; rootKey: MidiNote }
  ): Promise<void> {
    return auditionZoneComparison(this.pipelineCtx(), zoneId, mode, targetNote, sampleOverride);
  }

  public stopAudition(): void {
    stopAudition(this.pipelineCtx());
  }

  public async auditionPcm(
    channels: Float32Array | Float32Array[],
    sampleRate: number,
    mode: 'original' | 'resynator_v2' = 'original'
  ): Promise<void> {
    return auditionPcm(this.pipelineCtx(), channels, sampleRate, mode);
  }

  public getAudioSampleRate(): number {
    return getAudioSampleRate(this.pipelineCtx());
  }

  public getRealtimeSpectrum(): {
    bins: Uint8Array;
    rmsDb: number;
    isPlaying: boolean;
    mode: 'original' | 'resynthesis' | 'enhanced' | 'resynator_v2' | null;
  } {
    return getRealtimeSpectrum(this.pipelineCtx());
  }

  public getZoneLoopEditorData(zoneId?: string, regionId?: string): ZoneLoopEditorData | null {
    return getZoneLoopEditorData(this.pipelineCtx(), zoneId, regionId);
  }

  public async auditionLoop(
    zoneId: string,
    opts?: {
      regionId?: string;
      loopStartFrame?: number;
      loopEndFrame?: number;
      loopEnabled?: boolean;
      volumeDb?: number;
      pan?: number;
      detuneCents?: number;
      ampEnv?: DahdsrEnvelope;
    }
  ): Promise<void> {
    return auditionLoop(this.pipelineCtx(), zoneId, opts);
  }

  public async auditionRow(opts: { zoneId?: string; regionId?: string }): Promise<void> {
    return auditionRow(this.pipelineCtx(), opts);
  }

  public updateLiveLoopPoints(
    loopStartFrame: number,
    loopEndFrame: number,
    sampleRate: number,
    loopEnabled = true
  ): void {
    updateLiveLoopPoints(this.pipelineCtx(), loopStartFrame, loopEndFrame, sampleRate, loopEnabled);
  }

  public async playPolyNoteOn(opts: PolyNoteOnOptions): Promise<void> {
    return playPolyNoteOn(this.pipelineCtx(), opts);
  }

  public releasePolyNote(note: MidiNote): number | undefined {
    return releasePolyNote(this.pipelineCtx(), note);
  }
}
