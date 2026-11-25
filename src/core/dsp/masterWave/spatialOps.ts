import type { MasterChannelLayout } from '../../types.ts';
import { clamp } from '../DspMath.ts';
import { resampleAudioChannel } from '../WavDecoder.ts';

/**
 * 8.1b Spatial Expansion:
 * - 'original': keeps original channels (1ch or 2ch).
 * - 'stereo': expands 1ch mono to coherent 2.0 Stereo using complementary Mid/Side
 *   all-pass/micro-comb decorrelation (+Side on L, -Side on R -> 100% mono-compatible!).
 * - 'quad-surround': expands to 4.0 Quadraphonic Surround [FL, FR, RL, RR] honoring
 *   the Hartmann Neuron hardware's 4-channel surround architecture.
 */
export function expandSpatialChannels(
  channels: Float32Array[],
  sampleRate: number,
  layout: MasterChannelLayout
): Float32Array[] {
  const n = channels[0]?.length ?? 0;
  if (n === 0 || layout === 'original') {
    return channels.map((c) => new Float32Array(c));
  }

  let fl: Float32Array;
  let fr: Float32Array;

  if (channels.length >= 2) {
    fl = new Float32Array(channels[0]);
    fr = new Float32Array(channels[1]);
  } else {
    const mono = channels[0];
    fl = new Float32Array(n);
    fr = new Float32Array(n);
    const d1 = Math.max(1, Math.round(sampleRate * 0.0031));
    const d2 = Math.max(2, Math.round(sampleRate * 0.0074));
    let lpState = 0;
    const lpAlpha = Math.min(0.25, (2 * Math.PI * 250) / sampleRate);
    for (let i = 0; i < n; i++) {
      const m = mono[i];
      const s1 = i >= d1 ? mono[i - d1] : 0;
      const s2 = i >= d2 ? mono[i - d2] : 0;
      const rawDiff = 0.6 * (s1 - s2);
      lpState += lpAlpha * (rawDiff - lpState);
      const hpSide = (rawDiff - lpState) * 0.22;
      fl[i] = clamp(m + hpSide, -1.0, 1.0);
      fr[i] = clamp(m - hpSide, -1.0, 1.0);
    }
  }

  if (layout === 'stereo') {
    return [fl, fr];
  }

  const rl = new Float32Array(n);
  const rr = new Float32Array(n);
  const delayRL = Math.max(4, Math.round(sampleRate * 0.0143));
  const delayRR = Math.max(6, Math.round(sampleRate * 0.0189));
  const delayCross = Math.max(8, Math.round(sampleRate * 0.0267));
  const dampCoeff = Math.exp((-2 * Math.PI * 4800) / sampleRate);
  let lpRL = 0;
  let lpRR = 0;

  for (let i = 0; i < n; i++) {
    const sRL =
      0.72 * (i >= delayRL ? fl[i - delayRL] : 0) -
      0.38 * (i >= delayCross ? fr[i - delayCross] : 0);
    const sRR =
      0.72 * (i >= delayRR ? fr[i - delayRR] : 0) +
      0.38 * (i >= delayCross ? fl[i - delayCross] : 0);

    lpRL = (1 - dampCoeff) * sRL + dampCoeff * lpRL;
    lpRR = (1 - dampCoeff) * sRR + dampCoeff * lpRR;

    rl[i] = clamp(lpRL * 0.68, -1.0, 1.0);
    rr[i] = clamp(lpRR * 0.68, -1.0, 1.0);
  }

  return [fl, fr, rl, rr];
}

/**
 * Phase-compensated downmix from any channel layout (1ch, 2ch Stereo, or 4ch Quad Surround)
 * at any sample rate down to canonical 44.100 Hz Mono for classic `.scape`/`.sphere` compilation.
 */
export function downmixToClassicMono44k1(
  channels: Float32Array[],
  sampleRate: number
): Float32Array {
  const n = channels[0]?.length ?? 0;
  if (n === 0) return new Float32Array(0);

  const mono = new Float32Array(n);
  if (channels.length === 1) {
    mono.set(channels[0]);
  } else {
    const fl = channels[0];
    const fr = channels[1];
    for (let i = 0; i < n; i++) {
      mono[i] = (fl[i] + fr[i]) * 0.5;
    }
  }

  return sampleRate === 44100 ? mono : resampleAudioChannel(mono, sampleRate, 44100);
}
