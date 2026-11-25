// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Shared DAHDSR Envelope & Filter/Gain/Panner Chain
// ─────────────────────────────────────────────────────────

import { clamp } from '../dsp/DspMath.ts';
import type { DahdsrEnvelope, RegionFilterConfig } from '../types.ts';

export function scheduleDahdsrGain(
  gainNode: GainNode,
  now: number,
  targetLinearGain: number,
  env: DahdsrEnvelope,
  opts?: { useEnvStartLevel?: boolean; oneShotDurationSec?: number }
): { sustainLevel: number; releaseSec: number } {
  const dSec = Math.max(0, env.delaySec || 0);
  const aSec = Math.max(0.002, env.attackSec || 0.005);
  const hSec = Math.max(0, env.holdSec || 0);
  const decSec = Math.max(0.002, env.decaySec || 0.01);
  const sustainLevel = clamp(typeof env.sustainLevel === 'number' ? env.sustainLevel : 1.0, 0, 1);
  const susGain = clamp(targetLinearGain * sustainLevel, 0.00001, 4.0);
  const startGain = opts?.useEnvStartLevel
    ? clamp(targetLinearGain * (env.startLevel ?? 0), 0.00001, 4.0)
    : 0.00001;

  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(startGain, now);
  const tAttackStart = now + dSec;
  if (dSec > 0.001) {
    gainNode.gain.setValueAtTime(startGain, tAttackStart);
  }
  const tHoldStart = tAttackStart + aSec;
  gainNode.gain.linearRampToValueAtTime(targetLinearGain, tHoldStart);
  const tDecayStart = tHoldStart + hSec;
  if (hSec > 0.001) {
    gainNode.gain.setValueAtTime(targetLinearGain, tDecayStart);
  }
  const tSustainStart = tDecayStart + decSec;
  gainNode.gain.linearRampToValueAtTime(susGain, tSustainStart);

  if (opts?.oneShotDurationSec !== undefined) {
    const relSec = Math.max(0.02, env.releaseSec || 0.05);
    const tReleaseStart = Math.max(
      tSustainStart,
      now + Math.max(0, opts.oneShotDurationSec - relSec)
    );
    gainNode.gain.setValueAtTime(susGain, tReleaseStart);
    gainNode.gain.linearRampToValueAtTime(0.00001, tReleaseStart + relSec);
  }

  return { sustainLevel, releaseSec: Math.max(0.015, env.releaseSec ?? 0.2) };
}

export function connectFilterGainPanner(
  audioCtx: AudioContext,
  source: AudioBufferSourceNode,
  gainNode: GainNode,
  destination: AudioNode,
  filter?: RegionFilterConfig,
  pan?: number
): AudioNode[] {
  const nodes: AudioNode[] = [];
  let tail: AudioNode = source;

  if (filter?.enabled && typeof audioCtx.createBiquadFilter === 'function') {
    const biquad = audioCtx.createBiquadFilter();
    biquad.type =
      filter.type === 'hpf'
        ? 'highpass'
        : filter.type === 'bpf'
          ? 'bandpass'
          : filter.type === 'notch' || filter.type === 'brf'
            ? 'notch'
            : 'lowpass';
    biquad.frequency.value = clamp(filter.cutoffHz || 18000, 20, 20000);
    biquad.Q.value = clamp(Math.pow(10, (filter.resonanceDb ?? 0) / 20), 0.5, 20);
    tail.connect(biquad);
    tail = biquad;
    nodes.push(biquad);
  }

  tail.connect(gainNode);
  tail = gainNode;
  nodes.push(gainNode);

  const pannerFactory = (
    audioCtx as unknown as { createStereoPanner?: () => StereoPannerNode }
  ).createStereoPanner;
  if (typeof pan === 'number' && pan !== 0 && typeof pannerFactory === 'function') {
    const panner = pannerFactory.call(audioCtx);
    panner.pan.value = clamp(pan / 50.0, -1.0, 1.0);
    tail.connect(panner);
    tail = panner;
    nodes.push(panner);
  }

  tail.connect(destination);
  return nodes;
}
