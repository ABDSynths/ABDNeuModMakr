import type { AxionikResonatorShapers } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import type { AcousticDescriptors } from '../types.ts';
import { clamp, roundTo } from './types.ts';

/** 24 critical Bark band upper frequencies in Hz for formant & DDSP residual envelopes. */
export const BARK_BAND_EDGES_HZ = [
  100, 200, 300, 400, 510, 630, 770, 920, 1080, 1270, 1480, 1720,
  2000, 2320, 2700, 3150, 3700, 4400, 5300, 6400, 7700, 9500, 12000, 15500,
] as const;

/**
 * Derives physical and spectral Resonator v2 shapers (ABDAxionikVS expanded mode sonic matter model)
 * from deterministic `AcousticDescriptors`.
 */
export function deriveResonatorShapersFromDescriptors(
  desc: Partial<AcousticDescriptors> & {
    inharmonicityStiffness?: number;
    attackTimeMs?: number;
  }
): AxionikResonatorShapers {
  const inharmonicityB = roundTo(
    clamp(desc.inharmonicityB ?? desc.inharmonicityStiffness ?? 0, 0, 0.05),
    6
  );
  const entropyRoughness = roundTo(
    clamp(
      (1 - clamp(desc.harmonicity ?? 0.8, 0, 1)) * 0.6 +
        clamp(desc.spectralFlatness ?? 0.1, 0, 1) * 0.4,
      0,
      1
    ),
    4
  );
  const centroidHz = desc.spectralCentroidHz ?? 1800;
  const hfRollOffDbPerOct = roundTo(
    clamp(-6.0 + ((centroidHz - 2000) / 4000) * 3.0, -18, 0),
    2
  );
  return {
    inharmonicityB,
    parity: 0,
    entropyRoughness,
    spectralShiftHz: 0,
    hfRollOffDbPerOct,
    formantShiftSt: 0,
    formantPreserve: desc.isPercussiveOrNoise ? 0.25 : 0.85,
    residualMix: roundTo(clamp(1 - (desc.harmonicity ?? 0.85), 0.05, 0.85), 3),
    spatialSpread: 0.5,
  };
}

export function computeDeterministicBarkEnvelopes(
  amps: number[],
  offsets: number[],
  baseF0Hz: number,
  bandwidths: number[]
): { formantEnvelopeDb: number[]; residualBandsDb: number[] } {
  const f0 = baseF0Hz > 20 ? baseF0Hz : 220;
  const formantEnvelopeDb = new Array<number>(BARK_BAND_EDGES_HZ.length).fill(-96);
  const residualBandsDb = new Array<number>(BARK_BAND_EDGES_HZ.length).fill(-96);
  const harmonicEnergy = new Float64Array(BARK_BAND_EDGES_HZ.length);
  const residualEnergy = new Float64Array(BARK_BAND_EDGES_HZ.length);
  const counts = new Int32Array(BARK_BAND_EDGES_HZ.length);

  for (let i = 0; i < amps.length; i++) {
    const a = Math.max(0, amps[i] ?? 0);
    const bw = clamp(bandwidths[i] ?? 0, 0, 1);
    const freqHz = Math.max(20, (i + 1) * f0 + (offsets[i] ?? 0));
    let bandIdx = BARK_BAND_EDGES_HZ.length - 1;
    for (let b = 0; b < BARK_BAND_EDGES_HZ.length; b++) {
      if (freqHz <= BARK_BAND_EDGES_HZ[b]) {
        bandIdx = b;
        break;
      }
    }
    const e = a * a;
    harmonicEnergy[bandIdx] += e * (1 - 0.5 * bw);
    residualEnergy[bandIdx] += e * Math.max(0.02, bw);
    counts[bandIdx]++;
  }

  for (let b = 0; b < BARK_BAND_EDGES_HZ.length; b++) {
    const prevH = b > 0 ? harmonicEnergy[b - 1] : harmonicEnergy[b];
    const nextH =
      b + 1 < BARK_BAND_EDGES_HZ.length ? harmonicEnergy[b + 1] : harmonicEnergy[b];
    const smoothH = 0.25 * prevH + 0.5 * harmonicEnergy[b] + 0.25 * nextH;
    const smoothR =
      0.25 * (b > 0 ? residualEnergy[b - 1] : residualEnergy[b]) +
      0.5 * residualEnergy[b] +
      0.25 *
        (b + 1 < BARK_BAND_EDGES_HZ.length
          ? residualEnergy[b + 1]
          : residualEnergy[b]);
    formantEnvelopeDb[b] =
      smoothH > 1e-10 ? roundTo(clamp(10 * Math.log10(smoothH), -96, 6), 2) : -96;
    residualBandsDb[b] =
      smoothR > 1e-10 ? roundTo(clamp(10 * Math.log10(smoothR), -96, 6), 2) : -96;
  }
  return { formantEnvelopeDb, residualBandsDb };
}
