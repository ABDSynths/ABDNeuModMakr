// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Loop Editor Audition & Live Loop Point Updates
// ─────────────────────────────────────────────────────────

import { clamp } from '../dsp/DspMath.ts';
import { synthesizeDemoWav } from '../dsp/WavDecoder.ts';
import { DEFAULT_SAMPLE_NAME, parseRootKeyFromFilename } from '../sampleNaming.ts';
import { mirrorLoopRangeForReverse } from './audioBufferLruCache.ts';
import { getOrBuildLoopSampleBuffer } from './previewLoopBuffer.ts';
import { connectFilterGainPanner, scheduleDahdsrGain } from './previewSignalChain.ts';
import { attachSingleSourceCleanup } from './previewSimpleAudition.ts';
import type { AuditionLoopSampleOptions, PreviewRuntimeHost } from './previewTypes.ts';

export async function runAuditionLoopSample(
  host: PreviewRuntimeHost,
  opts: AuditionLoopSampleOptions
): Promise<void> {
  if (!(await host.ensureReadyContext())) return;
  const audioCtx = host.getAudioCtx();
  const analyser = host.getAnalyserNode();
  if (!audioCtx || !analyser) return;

  host.stopAudition();

  const samplePath = opts.sampleName || DEFAULT_SAMPLE_NAME;
  const rootKey = opts.rootKey ?? 60;
  const storedRaw = host.sources.getSampleBuffer(samplePath);
  const cacheable = Boolean(storedRaw);
  const raw =
    storedRaw ??
    synthesizeDemoWav('strings', parseRootKeyFromFilename(samplePath, rootKey), 44100, 1.0);

  const { entry, shouldReverse, wantLoop } = getOrBuildLoopSampleBuffer(
    audioCtx,
    host.bufferCache,
    raw,
    cacheable,
    opts
  );
  const {
    buffer: audioBuffer,
    sampleRate: sr,
    numSamples: outNumSamples,
    loopStartFrame: actualStartFrame,
    loopEndFrame: actualEndFrame,
  } = entry;

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;

  if (
    typeof opts.targetKey === 'number' &&
    typeof opts.rootKey === 'number' &&
    opts.targetKey !== opts.rootKey
  ) {
    const semitoneShift = opts.targetKey - opts.rootKey;
    source.playbackRate.value = clamp(Math.pow(2.0, semitoneShift / 12.0), 0.125, 8.0);
  } else {
    source.playbackRate.value = 1.0;
  }

  if (opts.detuneCents !== undefined && opts.detuneCents !== 0 && !isNaN(opts.detuneCents)) {
    source.detune.value = opts.detuneCents;
  }

  const totalDurSec = outNumSamples / sr;
  const startSec = clamp(actualStartFrame / sr, 0, Math.max(0, totalDurSec - 0.002));
  const endSec = clamp(actualEndFrame / sr, startSec + 0.002, totalDurSec);
  const loopOn = wantLoop && endSec > startSec;

  source.loop = loopOn;
  if (loopOn) {
    source.loopStart = startSec;
    source.loopEnd = endSec;
  }

  const volumeDb = typeof opts.volumeDb === 'number' ? opts.volumeDb : 0;
  const targetLinearGain = clamp(Math.pow(10.0, volumeDb / 20.0), 0.0001, 4.0);
  const gainNode = audioCtx.createGain();
  const now = audioCtx.currentTime;

  if (opts.ampEnv) {
    scheduleDahdsrGain(gainNode, now, targetLinearGain, opts.ampEnv, {
      oneShotDurationSec: loopOn ? undefined : totalDurSec,
    });
  } else {
    gainNode.gain.setValueAtTime(targetLinearGain, now);
  }

  const allNodes = connectFilterGainPanner(
    audioCtx,
    source,
    gainNode,
    analyser,
    opts.filter,
    opts.pan
  );
  attachSingleSourceCleanup(host, source, allNodes);

  host.setSinglePlaybackState({
    sourceNode: source,
    gainNode,
    intermediateNodes: allNodes,
    reversed: shouldReverse,
    mode: 'original',
  });
  const offsetSec = opts.startFromLoopStart && loopOn ? Math.max(0, startSec) : 0;
  source.start(0, offsetSec);
}

export function applyLiveLoopPoints(
  activeSourceNode: AudioBufferSourceNode | null,
  activeSourceReversed: boolean,
  loopStartFrame: number,
  loopEndFrame: number,
  sampleRate: number,
  loopEnabled = true
): void {
  if (!activeSourceNode || !activeSourceNode.buffer) return;
  const sr = Math.max(1, sampleRate || activeSourceNode.buffer.sampleRate);
  const dur = activeSourceNode.buffer.duration;
  let effStart = loopStartFrame;
  let effEnd = loopEndFrame;
  if (activeSourceReversed) {
    const mirrored = mirrorLoopRangeForReverse(
      loopStartFrame,
      loopEndFrame,
      activeSourceNode.buffer.length
    );
    effStart = mirrored.loopStart;
    effEnd = mirrored.loopEnd;
  }
  const startSec = clamp(effStart / sr, 0, Math.max(0, dur - 0.002));
  const endSec = clamp(effEnd / sr, startSec + 0.002, dur);
  const loopOn = loopEnabled && loopEndFrame > loopStartFrame;
  activeSourceNode.loop = loopOn;
  if (loopOn) {
    activeSourceNode.loopStart = startSec;
    activeSourceNode.loopEnd = endSec;
  }
}
