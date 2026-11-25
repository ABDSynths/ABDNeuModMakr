// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Piecewise Landmark Frame Time-Warping
// ─────────────────────────────────────────────────────────

import type { AxionikSpectralFrame } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { roundTo } from './types.ts';

export function warpFramesToCanonicalGrid(
  sourceFrames: readonly AxionikSpectralFrame[],
  targetPartialCount: number,
  targetFrameCount: number,
  srcAttackPeakIdx: number,
  srcSustainStartIdx: number,
  canonicalAttackPeak: number,
  canonicalSustainStart: number
): AxionikSpectralFrame[] {
  const srcLen = Math.max(1, sourceFrames.length);
  const safeSrcPeak = clamp(srcAttackPeakIdx, 0, Math.max(0, srcLen - 1));
  const safeSrcSust = clamp(srcSustainStartIdx, safeSrcPeak, Math.max(0, srcLen - 1));

  const out: AxionikSpectralFrame[] = new Array<AxionikSpectralFrame>(targetFrameCount);

  for (let t = 0; t < targetFrameCount; t++) {
    let srcPos: number;
    if (t <= canonicalAttackPeak) {
      const alpha = canonicalAttackPeak > 0 ? t / canonicalAttackPeak : 0;
      srcPos = alpha * safeSrcPeak;
    } else if (t <= canonicalSustainStart) {
      const span = Math.max(1, canonicalSustainStart - canonicalAttackPeak);
      const alpha = (t - canonicalAttackPeak) / span;
      srcPos = safeSrcPeak + alpha * (safeSrcSust - safeSrcPeak);
    } else {
      const span = Math.max(1, targetFrameCount - 1 - canonicalSustainStart);
      const alpha = (t - canonicalSustainStart) / span;
      srcPos = safeSrcSust + alpha * (srcLen - 1 - safeSrcSust);
    }

    const idx0 = clamp(Math.floor(srcPos), 0, srcLen - 1);
    const idx1 = clamp(idx0 + 1, 0, srcLen - 1);
    const frac = clamp(srcPos - idx0, 0, 1);

    const f0 = sourceFrames[idx0];
    const f1 = sourceFrames[idx1];

    const amps = new Array<number>(targetPartialCount);
    const offsets = new Array<number>(targetPartialCount);
    const bandwidths = new Array<number>(targetPartialCount);

    for (let k = 0; k < targetPartialCount; k++) {
      const a0 = f0?.amps[k] ?? 0;
      const a1 = f1?.amps[k] ?? 0;
      amps[k] = roundTo(a0 + (a1 - a0) * frac, 6);

      const o0 = f0?.offsets[k] ?? 0;
      const o1 = f1?.offsets[k] ?? 0;
      offsets[k] = roundTo(o0 + (o1 - o0) * frac, 4);

      const lastBw0 = f0?.bandwidths?.[f0.bandwidths.length - 1] ?? 0.05;
      const lastBw1 = f1?.bandwidths?.[f1.bandwidths.length - 1] ?? 0.05;
      const bw0 = f0?.bandwidths?.[k] ?? lastBw0;
      const bw1 = f1?.bandwidths?.[k] ?? lastBw1;
      bandwidths[k] = roundTo(bw0 + (bw1 - bw0) * frac, 4);
    }

    const formantEnvelopeDb = new Array<number>(24);
    const residualBandsDb = new Array<number>(24);
    for (let b = 0; b < 24; b++) {
      const fm0 = f0?.formantEnvelopeDb?.[b] ?? -60;
      const fm1 = f1?.formantEnvelopeDb?.[b] ?? -60;
      formantEnvelopeDb[b] = roundTo(fm0 + (fm1 - fm0) * frac, 2);

      const rs0 = f0?.residualBandsDb?.[b] ?? -78;
      const rs1 = f1?.residualBandsDb?.[b] ?? -78;
      residualBandsDb[b] = roundTo(rs0 + (rs1 - rs0) * frac, 2);
    }

    const hz0 = f0?.f0Hz ?? 0;
    const hz1 = f1?.f0Hz ?? hz0;
    const time0 = f0?.timeSec ?? idx0 * 0.03;
    const time1 = f1?.timeSec ?? idx1 * 0.03;

    const frame: AxionikSpectralFrame = {
      amps,
      offsets,
      f0Hz: roundTo(hz0 + (hz1 - hz0) * frac, 3),
      timeSec: roundTo(time0 + (time1 - time0) * frac, 4),
      bandwidths,
      formantEnvelopeDb,
      residualBandsDb,
    };

    if (t === 0 && f0?.phases && f0.phases.length > 0) {
      frame.phases = Array.from({ length: targetPartialCount }, (_, k) =>
        roundTo(f0.phases?.[k] ?? 0, 4)
      );
    }
    if (f0?.spatialQuad) {
      const q1 = f1?.spatialQuad ?? f0.spatialQuad;
      frame.spatialQuad = [
        roundTo(f0.spatialQuad[0] + (q1[0] - f0.spatialQuad[0]) * frac, 3),
        roundTo(f0.spatialQuad[1] + (q1[1] - f0.spatialQuad[1]) * frac, 3),
        roundTo(f0.spatialQuad[2] + (q1[2] - f0.spatialQuad[2]) * frac, 3),
        roundTo(f0.spatialQuad[3] + (q1[3] - f0.spatialQuad[3]) * frac, 3),
      ];
    }

    out[t] = frame;
  }

  return out;
}
