// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Modulation & Frame Landmark Analysis
// ─────────────────────────────────────────────────────────

import type {
  AxionikRegion,
  AxionikSpectralFrame,
  AxionikSpectralModel,
  AxionikSurfaceModulationProfile,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { roundTo } from './types.ts';

export function extractModulationProfile(
  frames: readonly AxionikSpectralFrame[]
): AxionikSurfaceModulationProfile {
  if (frames.length < 4) {
    return {
      modulationRateHz: 0,
      modulationDepth: 0,
      oddEvenModDepth: 0,
      estimatedDetuneCents: 0,
    };
  }

  const startIdx = Math.floor(frames.length * 0.25);
  const sustainFrames = frames.slice(startIdx);
  const n = sustainFrames.length;

  const totalEnv: number[] = [];
  const oddEvenRatio: number[] = [];
  let meanF0 = 220;

  for (const f of sustainFrames) {
    if (f.f0Hz && f.f0Hz > 20) meanF0 = f.f0Hz;
    let oddSum = 0;
    let evenSum = 0;
    for (let k = 0; k < f.amps.length; k++) {
      const a = Math.max(0, f.amps[k] ?? 0);
      if (k % 2 === 0) oddSum += a;
      else evenSum += a;
    }
    const tot = oddSum + evenSum;
    totalEnv.push(tot);
    oddEvenRatio.push(tot > 1e-6 ? (oddSum - evenSum) / tot : 0);
  }

  const meanAmp = totalEnv.reduce((a, b) => a + b, 0) / Math.max(1, n);
  let ampVarSum = 0;
  let zeroCrossings = 0;
  for (let i = 0; i < n; i++) {
    const diff = totalEnv[i] - meanAmp;
    ampVarSum += diff * diff;
    if (i > 0) {
      const prevDiff = totalEnv[i - 1] - meanAmp;
      if ((diff >= 0 && prevDiff < 0) || (diff < 0 && prevDiff >= 0)) {
        zeroCrossings++;
      }
    }
  }

  const stdAmp = Math.sqrt(ampVarSum / Math.max(1, n));
  const modulationDepth = roundTo(
    meanAmp > 1e-5 ? clamp((stdAmp / meanAmp) * 1.4, 0, 1) : 0,
    4
  );

  const tStart = sustainFrames[0]?.timeSec ?? 0;
  const tEnd = sustainFrames[n - 1]?.timeSec ?? n * 0.04;
  const durationSec = Math.max(0.15, tEnd - tStart);
  const modulationRateHz =
    modulationDepth > 0.03 ? roundTo(clamp(zeroCrossings / (2 * durationSec), 0.1, 18), 2) : 0;

  const meanOddEven = oddEvenRatio.reduce((a, b) => a + b, 0) / Math.max(1, n);
  let oeVar = 0;
  for (const r of oddEvenRatio) {
    oeVar += (r - meanOddEven) * (r - meanOddEven);
  }
  const oddEvenModDepth = roundTo(clamp(Math.sqrt(oeVar / Math.max(1, n)) * 2.0, 0, 1), 4);

  const estimatedDetuneCents =
    modulationRateHz > 0 && meanF0 > 20
      ? roundTo(clamp(1200 * Math.log2(1 + modulationRateHz / meanF0), 0.5, 50), 2)
      : 0;

  return {
    modulationRateHz,
    modulationDepth,
    oddEvenModDepth,
    estimatedDetuneCents,
  };
}

export function analyzeNodeLandmarks(
  model: AxionikSpectralModel,
  region: AxionikRegion
): {
  srcAttackPeakIdx: number;
  srcSustainStartIdx: number;
  sustainBehavior: 'looping_orbit' | 'decaying_oneshot';
  hfDampingDbPerSec: number;
} {
  const n = Math.max(1, model.frames.length);
  const frameEnergies = model.frames.map((f) =>
    f.amps.reduce((acc, a) => acc + Math.max(0, a), 0)
  );

  let peakIdx = 0;
  let peakVal = -1;
  const searchLimit = Math.max(1, Math.ceil(n * 0.6));
  for (let i = 0; i < searchLimit; i++) {
    if (frameEnergies[i] > peakVal) {
      peakVal = frameEnergies[i];
      peakIdx = i;
    }
  }

  const hasActiveLoop =
    Boolean(region.loop) &&
    region.loop?.mode !== 'no_loop' &&
    region.loop?.mode !== 'one_shot' &&
    (region.loop?.endFrame ?? 0) > (region.loop?.startFrame ?? 0);

  const tailEnergy = frameEnergies[n - 1] ?? 0;
  const sustainRatio = peakVal > 1e-6 ? tailEnergy / peakVal : 0;
  const sustainBehavior: 'looping_orbit' | 'decaying_oneshot' =
    hasActiveLoop || sustainRatio > 0.35 ? 'looping_orbit' : 'decaying_oneshot';

  const srcSustainStartIdx = Math.min(
    n - 1,
    Math.max(peakIdx + 1, Math.floor(peakIdx + (n - peakIdx) * 0.25))
  );

  const hfDampingDbPerSec = sustainBehavior === 'decaying_oneshot' ? 14.0 : 6.5;

  return {
    srcAttackPeakIdx: peakIdx,
    srcSustainStartIdx,
    sustainBehavior,
    hfDampingDbPerSec,
  };
}
