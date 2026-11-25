// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Polyphonic Voice AudioBuffer Builder & Cache
// ─────────────────────────────────────────────────────────

import { clamp } from '../dsp/DspMath.ts';
import { applyLoopCrossfade, generatePingPongLoopBuffer } from '../dsp/LoopEditorTools.ts';
import { decodeWav } from '../dsp/WavDecoder.ts';
import {
  type AudioBufferLruCache,
  type CachedAudioBufferEntry,
  mirrorLoopRangeForReverse,
} from './audioBufferLruCache.ts';
import { reverseFloatChannels } from './previewLoopBuffer.ts';
import type { PolyNoteOnOptions } from './previewTypes.ts';

export function getOrBuildPolySampleBuffer(
  audioCtx: AudioContext,
  bufferCache: AudioBufferLruCache,
  raw: ArrayBuffer,
  cacheable: boolean,
  opts: PolyNoteOnOptions
): CachedAudioBufferEntry {
  const rawStart = opts.sampleStartFrame ?? 0;
  const rawEnd = opts.sampleEndFrame ?? -1;
  const shouldReverse = Boolean(opts.reversed || opts.loopMode === 'loop_backward');
  const loopModeTag = opts.isReleaseTrigger ? 'rel' : (opts.loopMode ?? 'none');
  const ls = opts.loopStartFrame ?? 0;
  const le = opts.loopEndFrame ?? 0;
  const xfMs =
    opts.loopCrossfadeMs && opts.loopCrossfadeMs > 0 ? opts.loopCrossfadeMs : 0;
  const cacheKey = `${bufferCache.getRawId(raw)}|poly|st=${rawStart}|en=${rawEnd}|rev=${shouldReverse ? 1 : 0}|lm=${loopModeTag}|ls=${ls}|le=${le}|xf=${xfMs}`;

  const hit = cacheable ? bufferCache.get(cacheKey) : undefined;
  if (hit) return hit;

  const decoded = decodeWav(raw);
  const sr = Math.max(1, decoded.sampleRate);
  const totalFrames = Math.max(2, decoded.numSamples);
  const startTrim = clamp(rawStart, 0, totalFrames - 2);
  const endTrim = clamp(opts.sampleEndFrame ?? totalFrames, startTrim + 2, totalFrames);

  let channels: Float32Array[] = decoded.channels.map((ch) =>
    startTrim > 0 || endTrim < totalFrames ? ch.slice(startTrim, endTrim) : new Float32Array(ch)
  );
  if (shouldReverse) {
    channels = reverseFloatChannels(channels);
  }

  const trimmedLen = Math.max(2, channels[0].length);
  const relLoopStart = clamp((opts.loopStartFrame ?? 0) - startTrim, 0, trimmedLen - 2);
  const relLoopEnd = clamp((opts.loopEndFrame ?? 0) - startTrim, relLoopStart + 1, trimmedLen);
  const wantLoop =
    !opts.isReleaseTrigger &&
    opts.loopMode !== undefined &&
    opts.loopMode !== 'no_loop' &&
    opts.loopMode !== 'one_shot' &&
    relLoopEnd > relLoopStart + 1;
  const isPingPong = wantLoop && opts.loopMode === 'ping_pong';
  const xfadeFrames = wantLoop && xfMs > 0 ? Math.round((xfMs / 1000) * sr) : 0;

  let loopStartFrame = relLoopStart;
  let loopEndFrame = relLoopEnd;
  if (shouldReverse && wantLoop) {
    const mirrored = mirrorLoopRangeForReverse(relLoopStart, relLoopEnd, trimmedLen);
    loopStartFrame = mirrored.loopStart;
    loopEndFrame = mirrored.loopEnd;
  }

  let actualStartFrame = loopStartFrame;
  let actualEndFrame = loopEndFrame;
  if (xfadeFrames > 0 && !isPingPong) {
    channels = channels.map((ch) =>
      applyLoopCrossfade(ch, loopStartFrame, loopEndFrame, xfadeFrames, 'equal-power')
    );
  }
  if (isPingPong) {
    const p0 = generatePingPongLoopBuffer(channels[0], loopStartFrame, loopEndFrame);
    actualStartFrame = p0.loopStart;
    actualEndFrame = p0.loopEnd;
    channels =
      decoded.numChannels === 1
        ? [p0.pcm]
        : channels.map((ch) => generatePingPongLoopBuffer(ch, loopStartFrame, loopEndFrame).pcm);
  }

  const outNumSamples = channels[0].length;
  const audioBuffer = audioCtx.createBuffer(decoded.numChannels, outNumSamples, sr);
  for (let ch = 0; ch < decoded.numChannels; ch++) {
    audioBuffer.copyToChannel(new Float32Array(channels[ch]), ch);
  }
  const nextInput = {
    buffer: audioBuffer,
    sampleRate: sr,
    numSamples: outNumSamples,
    loopStartFrame: actualStartFrame,
    loopEndFrame: actualEndFrame,
    hasLoop: wantLoop,
  };
  return cacheable
    ? bufferCache.set(cacheKey, nextInput)
    : {
        ...nextInput,
        byteEstimate: Math.max(1, outNumSamples * Math.max(1, decoded.numChannels) * 4),
      };
}
