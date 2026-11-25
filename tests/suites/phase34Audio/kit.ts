// ── phase34Audio / kit — fixtures y helpers compartidos ──

import type { AudioInputSource } from '../../../vendor/@abdsynths/shared/Code/DspCore/TakeDsp/index.ts';

export function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
export function makeFakeSource(sampleRate = 48000, channels = 1): AudioInputSource {
  return {
    sampleRate,
    channels,
    start() {},
    stop() {},
  };
}
export function makeSineWithLeadAndNoise(
  sampleRate: number,
  leadSec: number,
  toneSec: number,
  tailSec: number,
  freqHz = 440,
  toneAmp = 0.4,
  noiseAmp = 0.008,
  hum50Amp = 0.02
): Float32Array {
  const leadFrames = Math.round(leadSec * sampleRate);
  const toneFrames = Math.round(toneSec * sampleRate);
  const tailFrames = Math.round(tailSec * sampleRate);
  const total = leadFrames + toneFrames + tailFrames;
  const out = new Float32Array(total);
  let seed = 1337;
  for (let i = 0; i < total; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const white = ((seed / 0x7fffffff) * 2 - 1) * noiseAmp;
    const hum = hum50Amp * Math.sin((2 * Math.PI * 50 * i) / sampleRate);
    let sig = white + hum;
    if (i >= leadFrames && i < leadFrames + toneFrames) {
      sig += toneAmp * Math.sin((2 * Math.PI * freqHz * (i - leadFrames)) / sampleRate);
    }
    out[i] = sig;
  }
  return out;
}
