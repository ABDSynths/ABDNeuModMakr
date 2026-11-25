/**
 * Dynamic split-band De-Esser (4.5 kHz – 11 kHz) that attenuates harsh sibilant bursts
 * and shrill resonances before 96 kHz upsampling / BWE.
 */
export function applyDynamicBandDeEsserDsp(
  pcm: Float32Array,
  sampleRate: number,
  thresholdDb: number = -22,
  maxReductionDb: number = 7.5
): Float32Array {
  const n = pcm.length;
  if (n < 64) return new Float32Array(pcm);
  const sr = Math.max(8000, sampleRate);

  const fcLow = Math.min(4500, sr * 0.42);
  const rcLow = 1.0 / (2.0 * Math.PI * fcLow);
  const dt = 1.0 / sr;
  const alphaLow = dt / (rcLow + dt);

  const fcHigh = Math.min(11500, sr * 0.48);
  const rcHigh = 1.0 / (2.0 * Math.PI * fcHigh);
  const alphaHigh = dt / (rcHigh + dt);

  const out = new Float32Array(n);
  const threshLin = Math.pow(10, thresholdDb / 20);
  const minGain = Math.pow(10, -Math.abs(maxReductionDb) / 20);
  const attackCoeff = Math.exp(-1.0 / (0.0015 * sr));
  const releaseCoeff = Math.exp(-1.0 / (0.035 * sr));

  let lpLow = 0;
  let lpHigh = 0;
  let envSib = 0;
  let envFull = 0;

  for (let i = 0; i < n; i++) {
    const x = pcm[i];
    lpLow += alphaLow * (x - lpLow);
    lpHigh += alphaHigh * (x - lpHigh);
    const sibBand = lpHigh - lpLow;
    const restBand = x - sibBand;

    const absSib = Math.abs(sibBand);
    const absFull = Math.abs(x);
    envSib =
      absSib > envSib ? attackCoeff * envSib + (1 - attackCoeff) * absSib : releaseCoeff * envSib;
    envFull = 0.995 * envFull + 0.005 * absFull;

    let gain = 1.0;
    if (envSib > threshLin && envSib > envFull * 0.38) {
      const overRatio = envSib / Math.max(1e-6, threshLin);
      const rawGain = 1.0 / Math.sqrt(overRatio);
      gain = Math.max(minGain, Math.min(1.0, rawGain));
    }
    out[i] = restBand + sibBand * gain;
  }

  return out;
}
