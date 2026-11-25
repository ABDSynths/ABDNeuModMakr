import { clamp } from '../DspMath.ts';

/**
 * 8.3 DSP Algorithmic Restoration at 96.000 Hz:
 * - Quantization De-noising Gate (removes 8/16-bit quantization floor hiss)
 * - Harmonic Bandwidth Extension (BWE): synthesizes coherent upper harmonics above
 *   the original Nyquist (up to 42 kHz in the 96 kHz domain) via multiband harmonic excitation.
 */
export function applyDspEnhancement96k(
  channels96k: Float32Array[],
  sampleRate = 96000,
  options: {
    originalSampleRate: number;
    enableDenoiseGate: boolean;
    enableBandwidthExtension: boolean;
  }
): Float32Array[] {
  const numCh = channels96k.length;
  const n = channels96k[0]?.length ?? 0;
  if (numCh === 0 || n === 0) return channels96k;

  const out: Float32Array[] = [];
  const origNyquist = Math.min(20000, options.originalSampleRate * 0.46);

  const hpExcCoeff = Math.exp((-2 * Math.PI * 3500) / sampleRate);
  const hpAirCoeff = Math.exp((-2 * Math.PI * origNyquist) / sampleRate);
  const lpCeilingCoeff = Math.exp((-2 * Math.PI * Math.min(42000, sampleRate * 0.44)) / sampleRate);

  for (let ch = 0; ch < numCh; ch++) {
    const src = channels96k[ch];
    const dst = new Float32Array(n);

    let envFollower = 0;
    let lp3500 = 0;
    let lpAir = 0;
    let lpCeil = 0;

    for (let i = 0; i < n; i++) {
      const x = src[i];
      const absX = Math.abs(x);
      envFollower =
        absX > envFollower
          ? 0.02 * absX + 0.98 * envFollower
          : 0.0005 * absX + 0.9995 * envFollower;

      let cleanX = x;
      if (options.enableDenoiseGate) {
        const gateFloor = 0.00025;
        if (envFollower < gateFloor) {
          const ratio = envFollower / gateFloor;
          cleanX = x * (ratio * ratio);
        }
      }

      let bweAir = 0;
      if (options.enableBandwidthExtension && sampleRate >= 88200) {
        lp3500 = (1 - hpExcCoeff) * cleanX + hpExcCoeff * lp3500;
        const highMid = cleanX - lp3500;
        const excited = Math.tanh(highMid * 2.4) - highMid * 1.85;
        lpAir = (1 - hpAirCoeff) * excited + hpAirCoeff * lpAir;
        const upperHarmonics = excited - lpAir;
        lpCeil = (1 - lpCeilingCoeff) * upperHarmonics + lpCeilingCoeff * lpCeil;
        bweAir = lpCeil * 0.18 * clamp(envFollower * 3.5, 0, 1);
      }

      dst[i] = clamp(cleanX + bweAir, -0.995, 0.995);
    }

    out.push(dst);
  }

  return out;
}
