// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Sliced Loop Default Sequence Builder
// Converts slice sample frame offsets into canonical ppq=96 sequence events.
// ─────────────────────────────────────────────────────────

import type { McxDefaultSequence, McxDefaultSequenceNote } from './types.ts';

export interface SliceSequenceInput {
  sliceFrames: readonly number[];
  totalFrames?: number;
  sampleRate?: number;
  sourceBpm?: number;
  baseMidiNote?: number;
  ppq?: number;
  midiNotes?: readonly number[];
}

export function buildSliceDefaultSequence(input: SliceSequenceInput): McxDefaultSequence | undefined {
  const frames = input.sliceFrames;
  if (!Array.isArray(frames) || frames.length === 0) return undefined;

  const sr = input.sampleRate && input.sampleRate > 0 ? input.sampleRate : 44100;
  const rawBpm = input.sourceBpm;
  const effectiveBpm = rawBpm && Number.isFinite(rawBpm) && rawBpm >= 20 && rawBpm <= 300 ? rawBpm : 120;
  const ppq = input.ppq === 480 ? 480 : 96;
  const baseMidi = input.baseMidiNote ?? 36;

  const lastSlice = frames[frames.length - 1] ?? 0;
  const effectiveTotalFrames = input.totalFrames && input.totalFrames > lastSlice
    ? input.totalFrames
    : Math.max(lastSlice + Math.round(sr * 0.25), Math.round(sr * (240 / effectiveBpm)));

  const totalBeats = (effectiveTotalFrames / sr) * (effectiveBpm / 60);
  const bars = Math.max(1, Math.min(16, Math.round(totalBeats / 4) || 1));
  const totalTicks = bars * 4 * ppq;
  const ticksPerSec = (effectiveBpm / 60) * ppq;

  const rawStarts = frames.map((f) => {
    const t = Math.round((Math.max(0, f) / sr) * ticksPerSec);
    return Math.min(totalTicks - 1, Math.max(0, t));
  });

  const notes: McxDefaultSequenceNote[] = [];
  for (let i = 0; i < rawStarts.length; i++) {
    const startTick = rawStarts[i];
    const nextTick = i + 1 < rawStarts.length ? Math.max(startTick + 1, rawStarts[i + 1]) : totalTicks;
    const durationTicks = Math.max(6, nextTick - startTick);
    const midiNote = Math.max(0, Math.min(127, input.midiNotes?.[i] ?? (baseMidi + i)));
    notes.push({ midiNote, startTick, durationTicks, velocity: 110 });
  }

  if (notes.length === 0) return undefined;
  return {
    bars,
    ppq,
    sourceBpm: Math.round(effectiveBpm * 10) / 10,
    mode: 'drum',
    notes,
  };
}
