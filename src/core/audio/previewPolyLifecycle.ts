// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Polyphonic Voice Release, Choke & Cleanup Lifecycle
// ─────────────────────────────────────────────────────────

import type { MidiNote } from '../types.ts';
import type { PolyVoiceState, PreviewRuntimeHost } from './previewTypes.ts';

export function cleanupPolyVoice(host: PreviewRuntimeHost, v: PolyVoiceState): void {
  if (v.cleanedUp) return;
  v.cleanedUp = true;
  if (v.cleanupTimer !== undefined) {
    clearTimeout(v.cleanupTimer);
    v.cleanupTimer = undefined;
  }
  host.activePolyVoices.delete(v.id);
  host.fadingPolyVoices.delete(v);
  try {
    v.sourceNode.disconnect();
  } catch {
    /* ignore */
  }
  for (const n of v.nodes) {
    try {
      n.disconnect();
    } catch {
      /* ignore */
    }
  }
  if (!host.getActiveSourceNode() && host.activePolyVoices.size === 0) {
    host.setActivePlaybackMode(null);
  }
}

export function fadePolyVoice(
  host: PreviewRuntimeHost,
  v: PolyVoiceState,
  fadeSec: number,
  removeImmediately: boolean
): void {
  if (removeImmediately) {
    host.activePolyVoices.delete(v.id);
    host.fadingPolyVoices.add(v);
  }
  const audioCtx = host.getAudioCtx();
  if (!audioCtx) {
    try {
      v.sourceNode.stop();
    } catch {
      /* ignore */
    }
    cleanupPolyVoice(host, v);
    return;
  }
  if (v.cleanupTimer !== undefined) {
    clearTimeout(v.cleanupTimer);
    v.cleanupTimer = undefined;
  }
  try {
    const now = audioCtx.currentTime;
    const cur = Math.max(0.00001, v.gainNode.gain.value);
    v.gainNode.gain.cancelScheduledValues(now);
    v.gainNode.gain.setValueAtTime(cur, now);
    v.gainNode.gain.linearRampToValueAtTime(0.00001, now + fadeSec);
    v.sourceNode.stop(now + fadeSec + 0.01);
    v.cleanupTimer = setTimeout(() => {
      v.cleanupTimer = undefined;
      cleanupPolyVoice(host, v);
    }, Math.round((fadeSec + 0.03) * 1000));
  } catch {
    cleanupPolyVoice(host, v);
  }
}

export function chokePolyVoice(host: PreviewRuntimeHost, v: PolyVoiceState): void {
  v.released = true;
  const fadeSec =
    v.offMode === 'normal'
      ? v.releaseSec
      : v.offMode === 'time'
        ? Math.max(0.004, v.offTimeSec)
        : 0.006;
  fadePolyVoice(host, v, fadeSec, false);
}

export function releasePolyNoteVoices(
  host: PreviewRuntimeHost,
  note: MidiNote
): number | undefined {
  const nowMs = performance.now();
  let maxHoldSec: number | undefined;
  for (const v of Array.from(host.activePolyVoices.values())) {
    if (v.note === note && !v.released) {
      const holdSec = Math.max(0, (nowMs - v.startedAtMs) / 1000);
      if (maxHoldSec === undefined || holdSec > maxHoldSec) {
        maxHoldSec = holdSec;
      }
      v.released = true;
      fadePolyVoice(host, v, v.releaseSec, false);
    }
  }
  return maxHoldSec;
}

export function stopAllPolyVoicesOnHost(host: PreviewRuntimeHost): void {
  for (const v of Array.from(host.activePolyVoices.values())) {
    v.released = true;
    v.stealing = true;
    fadePolyVoice(host, v, 0.015, true);
  }
}
