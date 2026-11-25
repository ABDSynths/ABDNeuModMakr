// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Audio Preview Service Types & Runtime Host
// ─────────────────────────────────────────────────────────

import type { AudioBufferLruCache } from './audioBufferLruCache.ts';
import type {
  DahdsrEnvelope,
  LoopMode,
  MidiNote,
  OffMode,
  RegionFilterConfig,
  Zone,
} from '../types.ts';

export interface PolyNoteOnOptions {
  note: MidiNote;
  velocity?: number; // 1..127
  sampleName: string;
  rootKey?: MidiNote;
  pitchKeytrack?: number; // 0..100
  detuneCents?: number;
  volumeDb?: number;
  pan?: number; // -50..+50
  gainMultiplier?: number; // e.g. crossfade * rt_decay
  loopMode?: LoopMode;
  loopStartFrame?: number;
  loopEndFrame?: number;
  loopCrossfadeMs?: number;
  sampleStartFrame?: number;
  sampleEndFrame?: number;
  reversed?: boolean;
  ampEnv?: DahdsrEnvelope;
  filter?: RegionFilterConfig;
  muteGroup?: number;
  offMode?: OffMode;
  offTimeSec?: number;
  maxPolyphony?: number;
  isReleaseTrigger?: boolean;
}

export interface PolyVoiceState {
  id: string;
  note: MidiNote;
  startedAtMs: number;
  released: boolean;
  stealing?: boolean;
  cleanedUp?: boolean;
  cleanupTimer?: ReturnType<typeof setTimeout>;
  muteGroup?: number;
  offMode: OffMode;
  offTimeSec: number;
  releaseSec: number;
  sustainLevel: number;
  targetGain: number;
  sourceNode: AudioBufferSourceNode;
  gainNode: GainNode;
  nodes: AudioNode[];
}

export type PreviewPlaybackMode = 'original' | 'resynthesis' | 'enhanced' | 'resynator_v2';

export interface PreviewSources {
  getZone(zoneId: string): Zone | undefined;
  getFirstZone(): Zone | undefined;
  getSampleBuffer(name: string): ArrayBuffer | undefined;
  setSampleBuffer(name: string, buffer: ArrayBuffer): void;
  /** Resynthesized mono PCM for the zone (Legacy DSP), if already inspected. */
  getResynthMono(zoneId: string): Float32Array | undefined;
  /** Enhanced DSP resynthesized mono PCM for the zone, if already inspected. */
  getEnhancedMono?(zoneId: string): Float32Array | undefined;
  /** Resynator v2 (motor WASM) stereo PCM for the zone at `targetNote`. */
  getResynatorV2Stereo?(
    zoneId: string,
    targetNote?: MidiNote
  ): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number } | undefined>;
  /** Ensure the zone has been spectrally inspected (populates resynth). */
  ensureSpectrum(zoneId: string): void;
}

export interface AuditionLoopSampleOptions {
  sampleName: string;
  rootKey?: MidiNote;
  targetKey?: MidiNote;
  loopStartFrame: number;
  loopEndFrame: number;
  loopEnabled?: boolean;
  loopMode?: LoopMode;
  loopCrossfadeMs?: number;
  volumeDb?: number;
  pan?: number;
  detuneCents?: number;
  ampEnv?: DahdsrEnvelope;
  filter?: RegionFilterConfig;
  reversed?: boolean;
  startFromLoopStart?: boolean;
}

export interface RealtimeSpectrumSnapshot {
  bins: Uint8Array;
  rmsDb: number;
  isPlaying: boolean;
  mode: PreviewPlaybackMode | null;
}

export interface PreviewRuntimeHost {
  readonly sources: PreviewSources;
  readonly bufferCache: AudioBufferLruCache;
  readonly activePolyVoices: Map<string, PolyVoiceState>;
  readonly fadingPolyVoices: Set<PolyVoiceState>;
  readonly auditionStopTimers: Set<ReturnType<typeof setTimeout>>;
  getAudioCtx(): AudioContext | null;
  getAnalyserNode(): AnalyserNode | null;
  getActiveSourceNode(): AudioBufferSourceNode | null;
  getActiveGainNode(): GainNode | null;
  getActiveIntermediateNodes(): AudioNode[];
  getActivePlaybackMode(): PreviewPlaybackMode | null;
  setSinglePlaybackState(state: {
    sourceNode: AudioBufferSourceNode | null;
    gainNode: GainNode | null;
    intermediateNodes: AudioNode[];
    reversed: boolean;
    mode?: PreviewPlaybackMode | null;
  }): void;
  setActivePlaybackMode(mode: PreviewPlaybackMode | null): void;
  nextPolyVoiceId(): string;
  ensureReadyContext(): Promise<boolean>;
  stopAudition(): void;
}
