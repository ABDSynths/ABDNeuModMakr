// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Pitch, Resolution & Outlier Analysis
// ─────────────────────────────────────────────────────────

import type {
  AxionikResolutionTier,
  AxionikSpectralModel,
  AxionikSpectralSurfaceNode,
  AxionikSurfaceTopology,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { midiNoteToHz } from '../WavDecoder.ts';
import { cosineSimilarity, roundTo } from './types.ts';

export function measureModelPitchAndHarmonicity(
  model: AxionikSpectralModel,
  nominalRootKey: number
): { measuredF0Hz: number; harmonicity: number; meanBarkFormantDb: number[] } {
  const f0Candidates: number[] = [];
  let harmonicEnergySum = 0;
  let noiseBandwidthSum = 0;
  const barkAccum = new Float64Array(24);
  let barkCount = 0;

  for (const frame of model.frames) {
    if (typeof frame.f0Hz === 'number' && frame.f0Hz > 15 && frame.f0Hz < 12000) {
      f0Candidates.push(frame.f0Hz);
    }
    let frameAmpSum = 0;
    let frameBwWeighted = 0;
    for (let i = 0; i < frame.amps.length; i++) {
      const a = Math.max(0, frame.amps[i] ?? 0);
      const bw = clamp(frame.bandwidths?.[i] ?? 0.05, 0, 1);
      frameAmpSum += a;
      frameBwWeighted += a * bw;
    }
    harmonicEnergySum += frameAmpSum;
    noiseBandwidthSum += frameBwWeighted;

    if (frame.formantEnvelopeDb && frame.formantEnvelopeDb.length > 0) {
      for (let b = 0; b < 24; b++) {
        barkAccum[b] += frame.formantEnvelopeDb[b] ?? -72;
      }
      barkCount++;
    }
  }

  let measuredF0Hz = midiNoteToHz(nominalRootKey);
  if (f0Candidates.length > 0) {
    f0Candidates.sort((a, b) => a - b);
    measuredF0Hz = f0Candidates[Math.floor(f0Candidates.length / 2)];
  }

  const avgNoisiness =
    harmonicEnergySum > 1e-6 ? clamp(noiseBandwidthSum / harmonicEnergySum, 0, 1) : 0.2;
  const harmonicity = roundTo(clamp(1 - avgNoisiness * 0.85, 0.05, 1), 4);

  const meanBarkFormantDb = new Array<number>(24);
  for (let b = 0; b < 24; b++) {
    meanBarkFormantDb[b] = roundTo(barkCount > 0 ? barkAccum[b] / barkCount : -48, 2);
  }

  return {
    measuredF0Hz: roundTo(measuredF0Hz, 3),
    harmonicity,
    meanBarkFormantDb,
  };
}

export function resolveAdaptiveSurfaceResolution(
  models: readonly AxionikSpectralModel[],
  options?: { strategy?: 'auto' | 'manual'; complexity?: number }
): {
  tier: AxionikResolutionTier;
  partialCount: number;
  frameCount: number;
} {
  if (options?.strategy === 'manual' && typeof options.complexity === 'number') {
    const c = clamp(Math.round(options.complexity), 1, 10);
    if (c <= 3) return { tier: 'compact', partialCount: 32, frameCount: 32 };
    if (c <= 6) return { tier: 'standard', partialCount: 64, frameCount: 48 };
    if (c <= 8) return { tier: 'hd', partialCount: 128, frameCount: 64 };
    return { tier: 'ultra-hd', partialCount: 256, frameCount: 96 };
  }

  let maxActivePartialIndex = 16;
  let minF0Hz = 440;
  let maxSourceFrames = 16;

  for (const m of models) {
    maxSourceFrames = Math.max(maxSourceFrames, m.frames.length);
    for (const f of m.frames) {
      if (typeof f.f0Hz === 'number' && f.f0Hz > 20) {
        minF0Hz = Math.min(minF0Hz, f.f0Hz);
      }
      for (let k = f.amps.length - 1; k >= 0; k--) {
        if ((f.amps[k] ?? 0) > 0.000126) {
          if (k + 1 > maxActivePartialIndex) {
            maxActivePartialIndex = k + 1;
          }
          break;
        }
      }
    }
  }

  if (maxActivePartialIndex > 128 || (minF0Hz < 75 && maxActivePartialIndex > 60)) {
    return { tier: 'ultra-hd', partialCount: 256, frameCount: maxSourceFrames >= 48 ? 96 : 64 };
  }
  if (maxActivePartialIndex > 56 || minF0Hz < 135 || models.length >= 16) {
    return { tier: 'hd', partialCount: 128, frameCount: 64 };
  }
  if (maxActivePartialIndex > 28 || maxSourceFrames > 24) {
    return { tier: 'standard', partialCount: 64, frameCount: 48 };
  }
  return { tier: 'compact', partialCount: 32, frameCount: 32 };
}

export function detectTimbralOutliersAndBodyFormant(
  nodes: AxionikSpectralSurfaceNode[],
  nodeBarkFormants: number[][],
  topology: AxionikSurfaceTopology
): { outlierNodeIds: string[]; globalBodyFormantDb: number[] } {
  const medianFormantDb = new Array<number>(24);
  for (let b = 0; b < 24; b++) {
    const col = nodeBarkFormants.map((arr) => arr[b] ?? -48).sort((x, y) => x - y);
    medianFormantDb[b] = col[Math.floor(col.length / 2)] ?? -48;
  }
  const sortedHarm = nodes.map((n) => n.harmonicity).sort((x, y) => x - y);
  const medianHarmonicity = sortedHarm[Math.floor(sortedHarm.length / 2)] ?? 0.85;

  const outlierNodeIds: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const barkSim = cosineSimilarity(nodeBarkFormants[i], medianFormantDb);
    let meanBarkDiffDb = 0;
    for (let b = 0; b < 24; b++) {
      meanBarkDiffDb += Math.abs((nodeBarkFormants[i][b] ?? -48) - medianFormantDb[b]);
    }
    meanBarkDiffDb /= 24;
    const barkDistPenalty = clamp(meanBarkDiffDb / 22, 0, 0.55);
    const harmDiff = Math.abs(nodes[i].harmonicity - medianHarmonicity);
    const coherence = roundTo(clamp(barkSim - barkDistPenalty - harmDiff * 0.35, 0, 1), 3);
    nodes[i].timbreCoherenceScore = coherence;

    if (topology === 'melodic_surface' && nodes.length >= 3 && coherence < 0.72) {
      nodes[i].isTimbralOutlier = true;
      outlierNodeIds.push(nodes[i].sampleRef || nodes[i].id);
    }
  }

  const globalBodyFormantDb = new Array<number>(24);
  const inlierFormants = nodeBarkFormants.filter((_, idx) => !nodes[idx].isTimbralOutlier);
  const effectiveFormants = inlierFormants.length > 0 ? inlierFormants : nodeBarkFormants;
  for (let b = 0; b < 24; b++) {
    const sum = effectiveFormants.reduce((acc, arr) => acc + (arr[b] ?? -48), 0);
    globalBodyFormantDb[b] = roundTo(sum / Math.max(1, effectiveFormants.length), 2);
  }

  return { outlierNodeIds, globalBodyFormantDb };
}
