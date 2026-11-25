// ─────────────────────────────────────────────────────────
// AudioPreviewService — Web Audio auditioning facade & shared singleton.
// Single owner of `sharedAudioContext` across `src/`. Operation details
// live under `./audio/preview*.ts`.
// ─────────────────────────────────────────────────────────

import { mirrorLoopRangeForReverse, type AudioBufferLruStats } from './audio/audioBufferLruCache.ts';
import { applyLiveLoopPoints, runAuditionLoopSample } from './audio/previewLoopAudition.ts';
import { releasePolyNoteVoices, stopAllPolyVoicesOnHost } from './audio/previewPolyLifecycle.ts';
import { runPlayPolyNoteOn } from './audio/previewPolyNoteOn.ts';
import { runAuditionPcm, runAuditionSample } from './audio/previewSimpleAudition.ts';
import {
  bindPreviewRuntimeHost,
  createPreviewMutableState,
  disposePreviewNodes,
  readRealtimeSpectrum,
  stopSingleAuditionNodes,
  type PreviewMutableState,
} from './audio/previewStopAndSpectrum.ts';
import type {
  AuditionLoopSampleOptions,
  PolyNoteOnOptions,
  PreviewPlaybackMode,
  PreviewRuntimeHost,
  PreviewSources,
  RealtimeSpectrumSnapshot,
} from './audio/previewTypes.ts';
import { runAuditionZoneComparison } from './audio/previewZoneCompare.ts';
import type { MidiNote } from './types.ts';

export { mirrorLoopRangeForReverse };
export type { AuditionLoopSampleOptions, PolyNoteOnOptions, PreviewPlaybackMode, PreviewSources };

let sharedAudioContext: AudioContext | null = null;

/** Returns the single shared application AudioContext singleton. */
export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') {
    return null;
  }
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioContext();
  }
  return sharedAudioContext;
}

export function peekSharedAudioContextSampleRate(fallback = 44100): number {
  if (
    sharedAudioContext &&
    sharedAudioContext.state !== 'closed' &&
    sharedAudioContext.sampleRate > 0
  ) {
    return sharedAudioContext.sampleRate;
  }
  return fallback;
}

export class AudioPreviewService {
  private readonly state: PreviewMutableState;
  private readonly host: PreviewRuntimeHost;

  constructor(sources: PreviewSources) {
    this.state = createPreviewMutableState(sources);
    this.host = bindPreviewRuntimeHost(
      this.state,
      getSharedAudioContext,
      () => this.stopAudition()
    );
  }

  public getAudioSampleRate(): number {
    return this.state.audioCtx?.sampleRate ?? peekSharedAudioContextSampleRate(44100);
  }

  public getBufferCacheStats(): AudioBufferLruStats {
    return this.state.bufferCache.getStats();
  }

  public clearBufferCache(): void {
    this.state.bufferCache.clear();
  }

  public getActivePolyVoiceCount(): number {
    return this.state.activePolyVoices.size;
  }

  public auditionPcm(
    channels: Float32Array | Float32Array[],
    sampleRate: number,
    mode: PreviewPlaybackMode = 'original'
  ): Promise<void> {
    return runAuditionPcm(this.host, channels, sampleRate, mode);
  }

  public auditionSample(samplePath: string, rootKey: MidiNote = 60): Promise<void> {
    return runAuditionSample(this.host, samplePath, rootKey);
  }

  public auditionZoneComparison(
    zoneId: string,
    mode: PreviewPlaybackMode,
    targetNote?: MidiNote,
    sampleOverride?: { sampleName: string; rootKey: MidiNote }
  ): Promise<void> {
    return runAuditionZoneComparison(this.host, zoneId, mode, targetNote, sampleOverride);
  }

  public auditionLoopSample(opts: AuditionLoopSampleOptions): Promise<void> {
    return runAuditionLoopSample(this.host, opts);
  }

  public updateLiveLoopPoints(
    loopStartFrame: number,
    loopEndFrame: number,
    sampleRate: number,
    loopEnabled = true
  ): void {
    applyLiveLoopPoints(
      this.state.activeSourceNode,
      this.state.activeSourceReversed,
      loopStartFrame,
      loopEndFrame,
      sampleRate,
      loopEnabled
    );
  }

  public stopAudition(): void {
    stopSingleAuditionNodes(this.host);
  }

  public playPolyNoteOn(opts: PolyNoteOnOptions): Promise<void> {
    return runPlayPolyNoteOn(this.host, opts);
  }

  public releasePolyNote(note: MidiNote): number | undefined {
    return releasePolyNoteVoices(this.host, note);
  }

  public stopAllPolyVoices(): void {
    stopAllPolyVoicesOnHost(this.host);
  }

  public getRealtimeSpectrum(): RealtimeSpectrumSnapshot {
    const active = Boolean(this.state.activeSourceNode || this.state.activePolyVoices.size > 0);
    return readRealtimeSpectrum(
      this.state.analyserNode,
      active,
      this.state.activePlaybackMode
    );
  }

  public disposeAudio(): void {
    disposePreviewNodes(this.host);
    if (this.state.analyserNode) {
      try { this.state.analyserNode.disconnect(); } catch { /* ignore */ }
      this.state.analyserNode = null;
    }
    if (this.state.audioCtx) {
      const ctx = this.state.audioCtx;
      this.state.audioCtx = null;
      if (sharedAudioContext === ctx) {
        sharedAudioContext = null;
      }
      void ctx.close();
    }
  }
}
