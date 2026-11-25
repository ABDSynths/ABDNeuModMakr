// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — DSP Conditioning Pipeline
// ─────────────────────────────────────────────────────────

import { detectPitchYinMpm, hzToMidiAndCents } from '@abdsynths/shared/dsp/acoustic-intelligence/pitchYinMpm.ts';
import { snapFrameToRisingZeroCrossing } from '@abdsynths/shared/dsp/slicer-loops/zeroCrossing.ts';

export interface DspConditioningOptions {
  autoLoop?: boolean;
  autoSlice?: string | number;
  detectPitch?: boolean;
  trimSilence?: boolean;
  dcBlock?: boolean;
  normalize?: boolean;
}

export interface DspConditioningResult {
  channels: Float32Array[];
  sampleRate: number;
  detectedMidiNote?: number;
  detectedDetuneCents?: number;
  loopStart?: number;
  loopEnd?: number;
  sliceMarkers?: number[];
}

export function applyDspConditioning(
  inputChannels: Float32Array[],
  sampleRate: number,
  options: DspConditioningOptions
): DspConditioningResult {
  if (inputChannels.length === 0 || inputChannels[0].length === 0) {
    return { channels: inputChannels, sampleRate };
  }

  let channels = inputChannels.map((c) => new Float32Array(c));
  let numFrames = channels[0].length;

  // 1. DC-Blocking Filter (20 Hz HPF)
  if (options.dcBlock) {
    const r = Math.exp((-2.0 * Math.PI * 20.0) / sampleRate);
    channels = channels.map((ch) => {
      const out = new Float32Array(ch.length);
      let x1 = 0;
      let y1 = 0;
      for (let i = 0; i < ch.length; i++) {
        const x = ch[i];
        const y = x - x1 + r * y1;
        out[i] = y;
        x1 = x;
        y1 = y;
      }
      return out;
    });
  }

  // 2. Silence Trimming (-60 dBFS threshold)
  if (options.trimSilence) {
    const threshold = Math.pow(10, -60 / 20); // ~0.001
    let startFrame = 0;
    while (startFrame < numFrames) {
      const maxAmp = Math.max(...channels.map((c) => Math.abs(c[startFrame])));
      if (maxAmp > threshold) break;
      startFrame++;
    }

    let endFrame = numFrames - 1;
    while (endFrame > startFrame) {
      const maxAmp = Math.max(...channels.map((c) => Math.abs(c[endFrame])));
      if (maxAmp > threshold) break;
      endFrame--;
    }

    if (startFrame < endFrame) {
      channels = channels.map((c) => c.slice(startFrame, endFrame + 1));
      numFrames = channels[0].length;
    }
  }

  // 3. Peak Normalization (-0.1 dBFS target = 0.988)
  if (options.normalize) {
    let peak = 0;
    for (const ch of channels) {
      for (let i = 0; i < ch.length; i++) {
        const abs = Math.abs(ch[i]);
        if (abs > peak) peak = abs;
      }
    }
    if (peak > 0.0001) {
      const scale = 0.9885 / peak;
      for (const ch of channels) {
        for (let i = 0; i < ch.length; i++) {
          ch[i] *= scale;
        }
      }
    }
  }

  // 4. Fundamental Frequency / Pitch Detection
  let detectedMidiNote: number | undefined;
  let detectedDetuneCents: number | undefined;
  if (options.detectPitch) {
    const est = detectPitchYinMpm(channels, sampleRate);
    if (est.f0Hz > 20 && est.harmonicity > 0.4) {
      const pitch = hzToMidiAndCents(est.f0Hz);
      detectedMidiNote = pitch.midiNote;
      detectedDetuneCents = pitch.centOffset;
    }
  }

  // 5. Intelligent AutoLoop Zero-Crossing Points
  let loopStart: number | undefined;
  let loopEnd: number | undefined;
  if (options.autoLoop && numFrames > 2048) {
    const targetStart = Math.floor(numFrames * 0.25);
    const targetEnd = Math.floor(numFrames * 0.85);
    loopStart = snapFrameToRisingZeroCrossing(channels[0], targetStart, 512);
    loopEnd = snapFrameToRisingZeroCrossing(channels[0], targetEnd, 512);
  }

  // 6. Grid Slice Markers
  let sliceMarkers: number[] | undefined;
  if (options.autoSlice) {
    const numSlices = typeof options.autoSlice === 'number' ? options.autoSlice : parseInt(options.autoSlice, 10);
    if (!Number.isNaN(numSlices) && numSlices > 1) {
      sliceMarkers = [];
      const sliceSize = Math.floor(numFrames / numSlices);
      for (let s = 0; s < numSlices; s++) {
        const rawMarker = s * sliceSize;
        sliceMarkers.push(snapFrameToRisingZeroCrossing(channels[0], rawMarker, 256));
      }
    }
  }

  return {
    channels,
    sampleRate,
    detectedMidiNote,
    detectedDetuneCents,
    loopStart,
    loopEnd,
    sliceMarkers,
  };
}

export function applyConditioningToBuffers(
  audioBuffers: Map<string, ArrayBuffer>,
  regions: Array<{ sampleName: string; rootKey: number; detuneCents?: number; loopMode?: string; loopStart?: number; loopEnd?: number }>,
  opts: DspConditioningOptions,
  decodeFn: (buf: ArrayBuffer) => { channels: Float32Array[]; sampleRate: number },
  encodeFn: (channels: Float32Array[], sr: number) => ArrayBuffer
): Map<string, ArrayBuffer> {
  const out = new Map<string, ArrayBuffer>();
  for (const [name, buf] of audioBuffers.entries()) {
    try {
      const dec = decodeFn(buf);
      const res = applyDspConditioning(dec.channels, dec.sampleRate, opts);
      out.set(name, encodeFn(res.channels, res.sampleRate));
      for (const reg of regions) {
        if (reg.sampleName === name) {
          if (res.detectedMidiNote !== undefined) reg.rootKey = res.detectedMidiNote;
          if (res.detectedDetuneCents !== undefined) reg.detuneCents = res.detectedDetuneCents;
          if (res.loopStart !== undefined && res.loopEnd !== undefined && res.loopEnd > res.loopStart) {
            reg.loopMode = 'loop_continuous';
            reg.loopStart = res.loopStart;
            reg.loopEnd = res.loopEnd;
          }
        }
      }
    } catch {
      out.set(name, buf);
    }
  }
  return out;
}
