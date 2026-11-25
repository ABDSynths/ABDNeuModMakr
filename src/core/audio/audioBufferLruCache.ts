// ─────────────────────────────────────────────────────────
// Bounded LRU AudioBuffer cache and reverse-loop frame math
// ─────────────────────────────────────────────────────────

import { clamp } from '../dsp/DspMath.ts';

export interface CachedAudioBufferEntry {
  buffer: AudioBuffer;
  sampleRate: number;
  numSamples: number;
  loopStartFrame: number;
  loopEndFrame: number;
  hasLoop: boolean;
  byteEstimate: number;
}

export interface AudioBufferLruStats {
  size: number;
  totalBytes: number;
  hits: number;
  misses: number;
  maxEntries: number;
  maxBytes: number;
}

/**
 * Mirrors `[loopStart, loopEnd]` inside `[0, totalFrames]` after full-buffer reversal.
 */
export function mirrorLoopRangeForReverse(
  loopStart: number,
  loopEnd: number,
  totalFrames: number
): { loopStart: number; loopEnd: number } {
  const safeTotal = Math.max(2, Math.floor(totalFrames));
  const s = clamp(Math.floor(loopStart), 0, safeTotal - 1);
  const e = clamp(Math.floor(loopEnd), s + 1, safeTotal);
  const mStart = clamp(safeTotal - e, 0, safeTotal - 1);
  const mEnd = clamp(safeTotal - s, mStart + 1, safeTotal);
  return { loopStart: mStart, loopEnd: mEnd };
}

export class AudioBufferLruCache {
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private readonly map = new Map<string, CachedAudioBufferEntry>();
  private readonly rawIds = new WeakMap<ArrayBuffer, number>();
  private nextRawId = 1;
  private totalBytes = 0;
  private hits = 0;
  private misses = 0;

  constructor(maxEntries = 64, maxBytes = 64 * 1024 * 1024) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
    this.maxBytes = Math.max(1024, Math.floor(maxBytes));
  }

  public getRawId(raw: ArrayBuffer): number {
    let id = this.rawIds.get(raw);
    if (id === undefined) {
      id = this.nextRawId++;
      this.rawIds.set(raw, id);
    }
    return id;
  }

  public get(key: string): CachedAudioBufferEntry | undefined {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    this.hits++;
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  public set(
    key: string,
    input: Omit<CachedAudioBufferEntry, 'byteEstimate'>
  ): CachedAudioBufferEntry {
    const channels = Math.max(1, input.buffer.numberOfChannels || 1);
    const byteEstimate = Math.max(1, input.numSamples * channels * 4);
    const entry: CachedAudioBufferEntry = { ...input, byteEstimate };
    if (byteEstimate > this.maxBytes) {
      return entry;
    }
    const existing = this.map.get(key);
    if (existing) {
      this.totalBytes = Math.max(0, this.totalBytes - existing.byteEstimate);
      this.map.delete(key);
    }
    this.map.set(key, entry);
    this.totalBytes += byteEstimate;

    while (this.map.size > this.maxEntries || this.totalBytes > this.maxBytes) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest) {
        this.totalBytes = Math.max(0, this.totalBytes - oldest.byteEstimate);
      }
    }
    return entry;
  }

  public clear(): void {
    this.map.clear();
    this.totalBytes = 0;
  }

  public getStats(): AudioBufferLruStats {
    return {
      size: this.map.size,
      totalBytes: this.totalBytes,
      hits: this.hits,
      misses: this.misses,
      maxEntries: this.maxEntries,
      maxBytes: this.maxBytes,
    };
  }
}
