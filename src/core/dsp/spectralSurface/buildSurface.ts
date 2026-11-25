// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Continuous Spectral Surface Builder
// ─────────────────────────────────────────────────────────

import type {
  AxionikRegion,
  AxionikSpectralModel,
  AxionikSpectralSurfaceNode,
  AxionikUnifiedSpectralSurface,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';
import { warpFramesToCanonicalGrid } from './frameWarping.ts';
import { analyzeNodeLandmarks, extractModulationProfile } from './modulationAndLandmarks.ts';
import {
  detectTimbralOutliersAndBodyFormant,
  measureModelPitchAndHarmonicity,
  resolveAdaptiveSurfaceResolution,
} from './pitchAndResolution.ts';
import { detectSurfaceTopology } from './topology.ts';
import type { BuildUnifiedSurfaceInput } from './types.ts';

export function buildUnifiedSpectralSurface(
  input: BuildUnifiedSurfaceInput
): AxionikUnifiedSpectralSurface {
  const allModels: AxionikSpectralModel[] = [input.primarySpectral];
  if (input.spectralBySample) {
    for (const m of Object.values(input.spectralBySample)) {
      allModels.push(m);
    }
  }

  const topoInfo = detectSurfaceTopology(
    input.regions,
    input.primarySpectral,
    input.spectralBySample,
    input.detectedCategory,
    input.topologyOverride
  );

  const resInfo = resolveAdaptiveSurfaceResolution(allModels, {
    strategy: input.resolutionStrategy ?? 'auto',
    complexity: input.complexity,
  });

  const canonicalAttackPeakFrame = Math.max(2, Math.round(resInfo.frameCount * 0.125));
  const canonicalSustainStartFrame = Math.max(
    canonicalAttackPeakFrame + 2,
    Math.round(resInfo.frameCount * 0.28)
  );

  const sourceRegions: AxionikRegion[] =
    input.regions.length > 0
      ? [...input.regions]
      : [
          {
            id: 'zone-1',
            sampleRef: 'root',
            lowKey: 0,
            highKey: 127,
            rootKey: 60,
            lowVel: 1,
            highVel: 127,
          },
        ];

  const nodes: AxionikSpectralSurfaceNode[] = [];
  const nodeBarkFormants: number[][] = [];

  for (const r of sourceRegions) {
    const model = input.spectralBySample?.[r.sampleRef] ?? input.primarySpectral;
    const pitchStats = measureModelPitchAndHarmonicity(model, r.rootKey);
    const landmarks = analyzeNodeLandmarks(model, r);
    const modulation = extractModulationProfile(model.frames);

    nodeBarkFormants.push(pitchStats.meanBarkFormantDb);

    const warpedFrames = warpFramesToCanonicalGrid(
      model.frames,
      resInfo.partialCount,
      resInfo.frameCount,
      landmarks.srcAttackPeakIdx,
      landmarks.srcSustainStartIdx,
      canonicalAttackPeakFrame,
      canonicalSustainStartFrame
    );

    const velocityCenter = Math.round((clamp(r.lowVel, 1, 127) + clamp(r.highVel, 1, 127)) * 0.5);

    nodes.push({
      id: r.id,
      sampleRef: r.sampleRef,
      rootKey: clamp(r.rootKey, 0, 127),
      lowKey: clamp(r.lowKey, 0, 127),
      highKey: clamp(r.highKey, 0, 127),
      velocityCenter: clamp(velocityCenter, 1, 127),
      lowVel: clamp(r.lowVel, 1, 127),
      highVel: clamp(r.highVel, 1, 127),
      measuredF0Hz: pitchStats.measuredF0Hz,
      harmonicity: pitchStats.harmonicity,
      timbreCoherenceScore: 1,
      isTimbralOutlier: false,
      attackPeakFrame: canonicalAttackPeakFrame,
      sustainStartFrame: canonicalSustainStartFrame,
      sustainEndFrame: resInfo.frameCount - 1,
      sustainBehavior: landmarks.sustainBehavior,
      hfDampingDbPerSec: landmarks.hfDampingDbPerSec,
      modulation,
      hybridTransient: r.hybridTransient,
      frames: warpedFrames,
    });
  }

  const { outlierNodeIds, globalBodyFormantDb } = detectTimbralOutliersAndBodyFormant(
    nodes,
    nodeBarkFormants,
    topoInfo.topology
  );

  nodes.sort((a, b) =>
    a.rootKey !== b.rootKey ? a.rootKey - b.rootKey : a.velocityCenter - b.velocityCenter
  );

  return {
    topology: topoInfo.topology,
    topologyDetectionReason: topoInfo.reason,
    pitchMonotonicityScore: topoInfo.pitchMonotonicityScore,
    adjacentFormantSimilarity: topoInfo.adjacentFormantSimilarity,
    resolutionTier: resInfo.tier,
    partialCount: resInfo.partialCount,
    frameCount: resInfo.frameCount,
    canonicalAttackPeakFrame,
    canonicalSustainStartFrame,
    globalBodyFormantDb,
    ...(outlierNodeIds.length > 0 ? { outlierNodeIds } : {}),
    ...(input.tempoSync
      ? {
          tempoSync: {
            enabled: Boolean(input.tempoSync.enabled),
            sourceBpm: clamp(input.tempoSync.sourceBpm || 120, 20, 300),
            ...(typeof input.tempoSync.targetBpm === 'number'
              ? { targetBpm: clamp(input.tempoSync.targetBpm, 20, 300) }
              : {}),
            barCount: Math.max(1, Math.round(input.tempoSync.barCount || 2)),
            timeSignature: input.tempoSync.timeSignature ?? [4, 4],
            ...(input.tempoSync.grooveMode ? { grooveMode: input.tempoSync.grooveMode } : {}),
            ...(typeof input.tempoSync.sliceCount === 'number'
              ? { sliceCount: input.tempoSync.sliceCount }
              : {}),
          },
        }
      : {}),
    nodes,
  };
}
