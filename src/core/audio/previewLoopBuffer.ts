// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Plain & Loop AudioBuffer Decoding / Caching
// ─────────────────────────────────────────────────────────

import { applyLoopCrossfade, generatePingPongLoopBuffer } from '../dsp/LoopEditorTools.ts';
import { decodeWav } from '../dsp/WavDecoder.ts';
import {
  type AudioBufferLruCache,
  type CachedAudioBufferEntry,
  mirrorLoopRangeForReverse,
} from './audioBufferLruCache.ts';
import type { AuditionLoopSampleOptions } from './previewTypes.ts';

export function reverseFloatChannels(channels: Float32Array[]): Float32Array[] {
  return channels.map((ch) => {
    const rev = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) rev[i] = ch[ch.length - 1 - i];
    return rev;
  });
}

export function getOrDecodePlainBuffer(
  audioCtx: AudioContext,
  bufferCache: AudioBufferLruCache,
  raw: ArrayBuffer,
  cacheable = true
): CachedAudioBufferEntry {
  const key = `${bufferCache.getRawId(raw)}|plain`;
  if (cacheable) {
    const hit = bufferCache.get(key);
    if (hit) return hit;
  }
  const decoded = decodeWav(raw);
  const audioBuffer = audioCtx.createBuffer(
    decoded.numChannels,
    decoded.numSamples,
    decoded.sampleRate
  );
  for (let ch = 0; ch < decoded.numChannels; ch++) {
    audioBuffer.copyToChannel(new Float32Array(decoded.channels[ch]), ch);
  }
  const input = {
    buffer: audioBuffer,
    sampleRate: decoded.sampleRate,
    numSamples: decoded.numSamples,
    loopStartFrame: 0,
    loopEndFrame: decoded.numSamples,
    hasLoop: false,
  };
  if (cacheable) {
    return bufferCache.set(key, input);
  }
  const channels = Math.max(1, decoded.numChannels);
  return { ...input, byteEstimate: Math.max(1, decoded.numSamples * channels * 4) };
}

export function getOrBuildLoopSampleBuffer(
  audioCtx: AudioContext,
  bufferCache: AudioBufferLruCache,
  raw: ArrayBuffer,
  cacheable: boolean,
  opts: AuditionLoopSampleOptions
): { entry: CachedAudioBufferEntry; shouldReverse: boolean; wantLoop: boolean } {
  const shouldReverse = Boolean(opts.reversed || opts.loopMode === 'loop_backward');
  const wantLoop =
    opts.loopEnabled !== false &&
    opts.loopMode !== 'no_loop' &&
    opts.loopMode !== 'one_shot';
  const isPingPong = wantLoop && opts.loopMode === 'ping_pong';
  const xfMs =
    wantLoop && opts.loopCrossfadeMs && opts.loopCrossfadeMs > 0
      ? opts.loopCrossfadeMs
      : 0;
  const cacheKey = `${bufferCache.getRawId(raw)}|loop|rev=${shouldReverse ? 1 : 0}|wl=${wantLoop ? (isPingPong ? 'pp' : '1') : '0'}|ls=${wantLoop ? opts.loopStartFrame : -1}|le=${wantLoop ? opts.loopEndFrame : -1}|xf=${xfMs}`;

  let entry = cacheable ? bufferCache.get(cacheKey) : undefined;
  if (!entry) {
    const decoded = decodeWav(raw);
    const sr = Math.max(1, decoded.sampleRate);
    const totalFrames = Math.max(2, decoded.numSamples);
    const effStartFrame =
      opts.loopStartFrame >= 0 && opts.loopStartFrame < totalFrames - 1
        ? opts.loopStartFrame
        : Math.floor(totalFrames * 0.2);
    const effEndFrame =
      opts.loopEndFrame > effStartFrame && opts.loopEndFrame <= totalFrames
        ? opts.loopEndFrame
        : Math.max(effStartFrame + 1, Math.floor(totalFrames * 0.85));
    const xfadeFrames = xfMs > 0 ? Math.round((xfMs / 1000) * sr) : 0;

    let processedChannels: Float32Array[] = decoded.channels;
    let loopStartFrame = effStartFrame;
    let loopEndFrame = effEndFrame;

    if (shouldReverse) {
      processedChannels = reverseFloatChannels(processedChannels);
      const mirrored = mirrorLoopRangeForReverse(effStartFrame, effEndFrame, totalFrames);
      loopStartFrame = mirrored.loopStart;
      loopEndFrame = mirrored.loopEnd;
    }

    let actualStartFrame = loopStartFrame;
    let actualEndFrame = loopEndFrame;

    if (xfadeFrames > 0 && !isPingPong) {
      processedChannels = processedChannels.map((ch) =>
        applyLoopCrossfade(ch, loopStartFrame, loopEndFrame, xfadeFrames, 'equal-power')
      );
    }

    if (isPingPong) {
      const p0 = generatePingPongLoopBuffer(processedChannels[0], loopStartFrame, loopEndFrame);
      actualStartFrame = p0.loopStart;
      actualEndFrame = p0.loopEnd;
      if (decoded.numChannels === 1) {
        processedChannels = [p0.pcm];
      } else {
        processedChannels = processedChannels.map(
          (ch) => generatePingPongLoopBuffer(ch, loopStartFrame, loopEndFrame).pcm
        );
      }
    }

    const outNumSamples = processedChannels[0].length;
    const audioBuffer = audioCtx.createBuffer(decoded.numChannels, outNumSamples, sr);
    for (let ch = 0; ch < decoded.numChannels; ch++) {
      audioBuffer.copyToChannel(new Float32Array(processedChannels[ch]), ch);
    }
    const nextInput = {
      buffer: audioBuffer,
      sampleRate: sr,
      numSamples: outNumSamples,
      loopStartFrame: actualStartFrame,
      loopEndFrame: actualEndFrame,
      hasLoop: wantLoop,
    };
    entry = cacheable
      ? bufferCache.set(cacheKey, nextInput)
      : {
          ...nextInput,
          byteEstimate: Math.max(1, outNumSamples * Math.max(1, decoded.numChannels) * 4),
        };
  }

  return { entry, shouldReverse, wantLoop };
}
