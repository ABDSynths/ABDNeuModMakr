// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Spectral Surface Automatic Topology Detection
// ─────────────────────────────────────────────────────────

import type {
  AxionikRegion,
  AxionikSpectralModel,
  AxionikSurfaceTopology,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { midiNoteToHz } from '../WavDecoder.ts';
import { measureModelPitchAndHarmonicity } from './pitchAndResolution.ts';
import { cosineSimilarity, roundTo } from './types.ts';

const DRUM_NAME_TOKENS =
  /\b(kick|bd|bassdrum|snare|sd|rim|clap|hat|hh|hihat|chh|ohh|tom|cymbal|crash|ride|cowbell|clave|conga|bongo|shaker|tamb|perc|808|909)\b/i;

export function detectSurfaceTopology(
  regions: readonly AxionikRegion[],
  primarySpectral: AxionikSpectralModel,
  spectralBySample?: Record<string, AxionikSpectralModel>,
  detectedCategory?: string,
  override?: 'auto' | AxionikSurfaceTopology
): {
  topology: AxionikSurfaceTopology;
  reason: string;
  pitchMonotonicityScore: number;
  adjacentFormantSimilarity: number;
} {
  if (override && override !== 'auto') {
    return {
      topology: override,
      reason: `Manual topology override (${override})`,
      pitchMonotonicityScore: override === 'melodic_surface' ? 1 : 0,
      adjacentFormantSimilarity: override === 'melodic_surface' ? 1 : 0.4,
    };
  }

  const catLower = (detectedCategory ?? '').toLowerCase();
  if (catLower.includes('drum') || catLower.includes('percussion kit')) {
    return {
      topology: 'drum_kit_surface',
      reason: `Category "${detectedCategory}" identified as Drum/Percussion Kit`,
      pitchMonotonicityScore: 0.15,
      adjacentFormantSimilarity: 0.35,
    };
  }

  const byKey = new Map<number, { region: AxionikRegion; model: AxionikSpectralModel }>();
  let drumNameHits = 0;
  let singleKeyRegions = 0;

  for (const r of regions) {
    if (DRUM_NAME_TOKENS.test(r.sampleRef) || DRUM_NAME_TOKENS.test(r.id)) {
      drumNameHits++;
    }
    if (r.lowKey === r.highKey) {
      singleKeyRegions++;
    }
    if (!byKey.has(r.rootKey)) {
      const model = spectralBySample?.[r.sampleRef] ?? primarySpectral;
      byKey.set(r.rootKey, { region: r, model });
    }
  }

  if (regions.length >= 3 && drumNameHits >= Math.ceil(regions.length * 0.4)) {
    return {
      topology: 'drum_kit_surface',
      reason: `Detected drum piece naming across ${drumNameHits}/${regions.length} regions`,
      pitchMonotonicityScore: 0.2,
      adjacentFormantSimilarity: 0.4,
    };
  }

  const sortedKeys = Array.from(byKey.keys()).sort((a, b) => a - b);
  if (sortedKeys.length <= 1) {
    return {
      topology: 'melodic_surface',
      reason: 'Single-pitch or velocity-layered instrument mapped to continuous melodic surface',
      pitchMonotonicityScore: 1,
      adjacentFormantSimilarity: 1,
    };
  }

  const keyStats = sortedKeys.map((k) => {
    const entry = byKey.get(k)!;
    const hasDedicatedSampleModel = Boolean(spectralBySample?.[entry.region.sampleRef]);
    const stats = measureModelPitchAndHarmonicity(entry.model, k);
    if (!hasDedicatedSampleModel && (entry.region.pitchKeytrack ?? 100) > 0) {
      stats.measuredF0Hz = roundTo(midiNoteToHz(k), 3);
    }
    return { key: k, ...stats };
  });

  let monotonicPairs = 0;
  let formantSimSum = 0;
  const pairCount = keyStats.length - 1;

  for (let i = 0; i < pairCount; i++) {
    const curr = keyStats[i];
    const next = keyStats[i + 1];
    const expectedRatio = Math.pow(2, (next.key - curr.key) / 12);
    const actualRatio = next.measuredF0Hz / Math.max(1, curr.measuredF0Hz);
    if (actualRatio > 1.01 && actualRatio >= expectedRatio * 0.65 && actualRatio <= expectedRatio * 1.55) {
      monotonicPairs++;
    }
    formantSimSum += cosineSimilarity(curr.meanBarkFormantDb, next.meanBarkFormantDb);
  }

  const pitchMonotonicityScore = roundTo(monotonicPairs / Math.max(1, pairCount), 3);
  const adjacentFormantSimilarity = roundTo(formantSimSum / Math.max(1, pairCount), 3);
  const meanHarmonicity =
    keyStats.reduce((acc, s) => acc + s.harmonicity, 0) / Math.max(1, keyStats.length);

  if (pitchMonotonicityScore < 0.6 || (singleKeyRegions === regions.length && meanHarmonicity < 0.45)) {
    return {
      topology: 'drum_kit_surface',
      reason: `Non-monotonic pitch progression across keys (monotonicity=${pitchMonotonicityScore}, harmonicity=${roundTo(meanHarmonicity, 2)}) -> isolated per-key velocity surfaces`,
      pitchMonotonicityScore,
      adjacentFormantSimilarity,
    };
  }

  return {
    topology: 'melodic_surface',
    reason: `Monotonic tuned progression across ${sortedKeys.length} pitch anchors (monotonicity=${pitchMonotonicityScore}, formantSimilarity=${adjacentFormantSimilarity})`,
    pitchMonotonicityScore,
    adjacentFormantSimilarity,
  };
}
