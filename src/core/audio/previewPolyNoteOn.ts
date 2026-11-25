// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Polyphonic Note-On Voice Allocation & Playback
// ─────────────────────────────────────────────────────────

import { selectVoiceToSteal } from '@abdsynths/shared/formats/sampler';
import { clamp } from '../dsp/DspMath.ts';
import { synthesizeDemoWav } from '../dsp/WavDecoder.ts';
import { DEFAULT_SAMPLE_NAME, parseRootKeyFromFilename } from '../sampleNaming.ts';
import { getOrBuildPolySampleBuffer } from './previewPolyBuffer.ts';
import { chokePolyVoice, cleanupPolyVoice, fadePolyVoice } from './previewPolyLifecycle.ts';
import { connectFilterGainPanner, scheduleDahdsrGain } from './previewSignalChain.ts';
import type { PolyNoteOnOptions, PolyVoiceState, PreviewRuntimeHost } from './previewTypes.ts';

export async function runPlayPolyNoteOn(
  host: PreviewRuntimeHost,
  opts: PolyNoteOnOptions
): Promise<void> {
  if (!(await host.ensureReadyContext())) return;
  const audioCtx = host.getAudioCtx();
  const analyser = host.getAnalyserNode();
  if (!audioCtx || !analyser) return;

  // 1. Choke groups (group / off_by)
  if (opts.muteGroup && opts.muteGroup > 0) {
    for (const v of Array.from(host.activePolyVoices.values())) {
      if (v.muteGroup === opts.muteGroup && !v.released) {
        chokePolyVoice(host, v);
      }
    }
  }

  // 2. Polyphony cap + clean-room envelope/age voice stealing
  const maxPoly = Math.max(1, Math.min(64, opts.maxPolyphony ?? 32));
  while (host.activePolyVoices.size >= maxPoly) {
    const nowMs = performance.now();
    const victimId = selectVoiceToSteal(
      Array.from(host.activePolyVoices.values()).map((v) => ({
        id: v.id,
        ageMs: Math.max(0, nowMs - v.startedAtMs),
        envelopeLevel: v.released ? v.sustainLevel * 0.25 : v.sustainLevel,
      }))
    );
    if (!victimId) break;
    const victim = host.activePolyVoices.get(victimId);
    if (!victim) break;
    victim.released = true;
    victim.stealing = true;
    fadePolyVoice(host, victim, 0.008, true);
  }

  const samplePath = opts.sampleName || DEFAULT_SAMPLE_NAME;
  const rootKey = opts.rootKey ?? 60;
  const storedRaw = host.sources.getSampleBuffer(samplePath);
  const cacheable = Boolean(storedRaw);
  const raw =
    storedRaw ??
    synthesizeDemoWav('strings', parseRootKeyFromFilename(samplePath, rootKey), 44100, 1.0);

  const {
    buffer: audioBuffer,
    sampleRate: sr,
    numSamples: outNumSamples,
    loopStartFrame: actualStartFrame,
    loopEndFrame: actualEndFrame,
    hasLoop,
  } = getOrBuildPolySampleBuffer(audioCtx, host.bufferCache, raw, cacheable, opts);

  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  const keytrack = (opts.pitchKeytrack ?? 100) / 100;
  const semitoneShift = (opts.note - rootKey) * keytrack;
  source.playbackRate.value = clamp(Math.pow(2.0, semitoneShift / 12.0), 0.125, 8.0);
  if (opts.detuneCents) {
    source.detune.value = opts.detuneCents;
  }

  const durSec = outNumSamples / sr;
  const loopStartSec = clamp(actualStartFrame / sr, 0, Math.max(0, durSec - 0.002));
  const loopEndSec = clamp(actualEndFrame / sr, loopStartSec + 0.002, durSec);
  if (hasLoop && loopEndSec > loopStartSec) {
    source.loop = true;
    source.loopStart = loopStartSec;
    source.loopEnd = loopEndSec;
  }

  const velNorm = clamp((opts.velocity ?? 100) / 127, 0.02, 1.0);
  const volLinear = Math.pow(10.0, (opts.volumeDb ?? 0) / 20.0);
  const mult = clamp(opts.gainMultiplier ?? 1.0, 0, 1);
  const targetLinearGain = clamp(volLinear * velNorm * mult, 0.00005, 4.0);

  const gainNode = audioCtx.createGain();
  const now = audioCtx.currentTime;
  const env = opts.ampEnv;
  const scheduled = env
    ? scheduleDahdsrGain(gainNode, now, targetLinearGain, env, { useEnvStartLevel: true })
    : null;
  if (!env) {
    gainNode.gain.setValueAtTime(targetLinearGain, now);
  }
  const releaseSec = scheduled ? scheduled.releaseSec : 0.2;
  const sustainLevel = scheduled ? scheduled.sustainLevel : 1.0;

  const nodes = connectFilterGainPanner(
    audioCtx,
    source,
    gainNode,
    analyser,
    opts.filter,
    opts.pan
  );

  const voiceId = host.nextPolyVoiceId();
  const voiceState: PolyVoiceState = {
    id: voiceId,
    note: opts.note,
    startedAtMs: performance.now(),
    released: Boolean(opts.isReleaseTrigger),
    muteGroup: opts.muteGroup,
    offMode: opts.offMode ?? 'fast',
    offTimeSec: opts.offTimeSec ?? 0.06,
    releaseSec,
    sustainLevel,
    targetGain: targetLinearGain,
    sourceNode: source,
    gainNode,
    nodes,
  };

  source.onended = () => cleanupPolyVoice(host, voiceState);
  host.activePolyVoices.set(voiceId, voiceState);
  host.setActivePlaybackMode('original');
  source.start(0);
}
