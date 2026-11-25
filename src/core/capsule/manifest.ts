// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule manifest.json
// ─────────────────────────────────────────────────────────

import type { TimeCapsuleManifest } from '../types.ts';
import type { CapsuleLayerStatsSummary } from './layerStats.ts';
import type { CapsuleBuildContext } from './buildContext.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

export function buildCapsuleManifest(
  input: TimeCapsuleBuildInput,
  stats: CapsuleLayerStatsSummary,
  ctx: CapsuleBuildContext
): TimeCapsuleManifest {
  const coverArtwork = ctx.coverArtwork;
  const coverWebpBytes = ctx.coverWebpBytes;

  return {
    magic: 'NEURONMM_TIMECAPSULE',
    version: '1.0.0',
    createdAt: input.previousProvenance?.createdAt ?? ctx.nowIso,
    slot: ctx.slot,
    modelName: ctx.fullName,
    processConfig: structuredClone(input.processConfig),
    zones: structuredClone(input.zones),
    extendedRegions: structuredClone(ctx.extRegions),
    articulation: structuredClone(ctx.articulation),
    detectedInstrumentCategory: input.detectedInstrumentCategory,
    presentLayers: stats.presentLayers,
    hasCoverArtwork: coverWebpBytes !== null,
    coverArtworkMeta:
      coverArtwork && coverWebpBytes
        ? {
            width: coverArtwork.width,
            height: coverArtwork.height,
            byteLength: coverWebpBytes.byteLength,
            originalName: coverArtwork.originalName,
            updatedAt: coverArtwork.updatedAt,
          }
        : undefined,
  };
}
