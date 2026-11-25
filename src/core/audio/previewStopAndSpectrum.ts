// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Audition Stop, Host Wiring, Spectrum & Disposal
// ─────────────────────────────────────────────────────────

import { linearToDb } from '../dsp/DspMath.ts';
import { AudioBufferLruCache } from './audioBufferLruCache.ts';
import { cleanupPolyVoice, stopAllPolyVoicesOnHost } from './previewPolyLifecycle.ts';
import type {
  PolyVoiceState,
  PreviewPlaybackMode,
  PreviewRuntimeHost,
  PreviewSources,
  RealtimeSpectrumSnapshot,
} from './previewTypes.ts';

export interface PreviewMutableState {
  readonly sources: PreviewSources;
  readonly bufferCache: AudioBufferLruCache;
  readonly activePolyVoices: Map<string, PolyVoiceState>;
  readonly fadingPolyVoices: Set<PolyVoiceState>;
  readonly auditionStopTimers: Set<ReturnType<typeof setTimeout>>;
  audioCtx: AudioContext | null;
  analyserNode: AnalyserNode | null;
  activeSourceNode: AudioBufferSourceNode | null;
  activeGainNode: GainNode | null;
  activeIntermediateNodes: AudioNode[];
  activePlaybackMode: PreviewPlaybackMode | null;
  activeSourceReversed: boolean;
  polyVoiceSeq: number;
}

export function createPreviewMutableState(sources: PreviewSources): PreviewMutableState {
  return {
    sources,
    bufferCache: new AudioBufferLruCache(),
    activePolyVoices: new Map(),
    fadingPolyVoices: new Set(),
    auditionStopTimers: new Set(),
    audioCtx: null,
    analyserNode: null,
    activeSourceNode: null,
    activeGainNode: null,
    activeIntermediateNodes: [],
    activePlaybackMode: null,
    activeSourceReversed: false,
    polyVoiceSeq: 0,
  };
}

export function bindPreviewRuntimeHost(
  state: PreviewMutableState,
  getSharedCtx: () => AudioContext | null,
  stopAudition: () => void
): PreviewRuntimeHost {
  return {
    sources: state.sources,
    bufferCache: state.bufferCache,
    activePolyVoices: state.activePolyVoices,
    fadingPolyVoices: state.fadingPolyVoices,
    auditionStopTimers: state.auditionStopTimers,
    getAudioCtx: () => state.audioCtx,
    getAnalyserNode: () => state.analyserNode,
    getActiveSourceNode: () => state.activeSourceNode,
    getActiveGainNode: () => state.activeGainNode,
    getActiveIntermediateNodes: () => state.activeIntermediateNodes,
    getActivePlaybackMode: () => state.activePlaybackMode,
    setSinglePlaybackState: (s) => {
      state.activeSourceNode = s.sourceNode;
      state.activeGainNode = s.gainNode;
      state.activeIntermediateNodes = s.intermediateNodes;
      state.activeSourceReversed = s.reversed;
      if (s.mode !== undefined) state.activePlaybackMode = s.mode;
    },
    setActivePlaybackMode: (mode) => {
      state.activePlaybackMode = mode;
    },
    nextPolyVoiceId: () => `pv_${++state.polyVoiceSeq}`,
    ensureReadyContext: async () => {
      if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return false;
      const ctx = getSharedCtx();
      if (!ctx) return false;
      if (state.audioCtx !== ctx || !state.analyserNode) {
        if (state.analyserNode) {
          try { state.analyserNode.disconnect(); } catch { /* ignore */ }
        }
        state.audioCtx = ctx;
        state.bufferCache.clear();
        state.analyserNode = ctx.createAnalyser();
        state.analyserNode.fftSize = 2048;
        state.analyserNode.smoothingTimeConstant = 0.78;
        state.analyserNode.connect(ctx.destination);
      }
      if (!state.audioCtx || !state.analyserNode) return false;
      if (state.audioCtx.state === 'suspended') await state.audioCtx.resume();
      return true;
    },
    stopAudition,
  };
}

export function stopSingleAuditionNodes(host: PreviewRuntimeHost): void {
  stopAllPolyVoicesOnHost(host);
  const audioCtx = host.getAudioCtx();
  const activeGain = host.getActiveGainNode();
  if (activeGain && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      const cur = activeGain.gain.value;
      activeGain.gain.cancelScheduledValues(now);
      activeGain.gain.setValueAtTime(Math.max(0.00001, cur), now);
      activeGain.gain.linearRampToValueAtTime(0.00001, now + 0.025);
    } catch { /* Ignore */ }
  }
  const activeSource = host.getActiveSourceNode();
  if (activeSource) {
    try {
      if (audioCtx) {
        activeSource.stop(audioCtx.currentTime + 0.03);
        const t = setTimeout(() => {
          host.auditionStopTimers.delete(t);
          try { activeSource.disconnect(); } catch { /* Ignore */ }
        }, 40);
        host.auditionStopTimers.add(t);
      } else {
        activeSource.stop();
        try { activeSource.disconnect(); } catch { /* Ignore */ }
      }
    } catch { /* Ignore */ }
  }
  const intermediateNodes = host.getActiveIntermediateNodes();
  if (intermediateNodes.length > 0) {
    const nodesToDisconnect = [...intermediateNodes];
    const t = setTimeout(() => {
      host.auditionStopTimers.delete(t);
      for (const n of nodesToDisconnect) {
        try { n.disconnect(); } catch { /* Ignore */ }
      }
    }, 40);
    host.auditionStopTimers.add(t);
  }
  host.setSinglePlaybackState({ sourceNode: null, gainNode: null, intermediateNodes: [], reversed: false, mode: null });
}

export function readRealtimeSpectrum(
  analyserNode: AnalyserNode | null,
  hasActivePlayback: boolean,
  mode: PreviewPlaybackMode | null
): RealtimeSpectrumSnapshot {
  if (!analyserNode || !hasActivePlayback) {
    return { bins: new Uint8Array(64), rmsDb: -96, isPlaying: false, mode: null };
  }
  const freqBins = new Uint8Array(analyserNode.frequencyBinCount);
  analyserNode.getByteFrequencyData(freqBins);
  const timeBytes = new Uint8Array(analyserNode.fftSize);
  analyserNode.getByteTimeDomainData(timeBytes);
  let sumSq = 0;
  for (let i = 0; i < timeBytes.length; i++) {
    const norm = (timeBytes[i] - 128) / 128.0;
    sumSq += norm * norm;
  }
  const rmsDb = Number(linearToDb(Math.sqrt(sumSq / timeBytes.length), -96, 1e-5).toFixed(1));
  return { bins: freqBins.subarray(0, 128), rmsDb, isPlaying: true, mode };
}

export function disposePreviewNodes(host: PreviewRuntimeHost): void {
  stopSingleAuditionNodes(host);
  for (const t of Array.from(host.auditionStopTimers)) clearTimeout(t);
  host.auditionStopTimers.clear();
  for (const v of Array.from(host.fadingPolyVoices)) {
    try { v.sourceNode.stop(); } catch { /* ignore */ }
    cleanupPolyVoice(host, v);
  }
  host.bufferCache.clear();
}
