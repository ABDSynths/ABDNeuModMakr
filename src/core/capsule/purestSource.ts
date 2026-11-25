// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Anti-Photocopy Lineage Resolver
// ─────────────────────────────────────────────────────────

import type { NeuronAssetStore } from '../storage/NeuronAssetStore.ts';
import type { PurestZoneSource } from './types.ts';

/**
 * Strictly resolves the purest primary source for a zone sample so re-processing
 * NEVER re-compresses or re-analyzes a degraded `04_classic_enhanced` derivative.
 *
 * Priority order:
 *   1. `01_raw_source` in `NeuronAssetStore` (unaltered original WAV/AIFF before Master Wave promotion)
 *   2. `02_legacy_original` in `NeuronAssetStore` (untouched factory `.scape`/`.sphere` binaries)
 *   3. Current unpromoted WAV buffer in `activeSampleBuffers`
 */
export function resolvePurestSourceForSample(
  sampleName: string,
  assetStore: NeuronAssetStore,
  activeSampleBuffers: ReadonlyMap<string, ArrayBuffer>
): PurestZoneSource | null {
  const rawName = assetStore.resolveRawSampleName(sampleName);
  const rawBuf = assetStore.getRawSourceSync(rawName);
  if (rawBuf) {
    return {
      sourceLayer: '01_raw_source',
      rawSampleName: rawName,
      rawBuffer: rawBuf,
    };
  }

  const legacyRec = assetStore.getLegacyOriginalSampleSync(sampleName);
  if (legacyRec) {
    return {
      sourceLayer: '02_legacy_original',
      sampleName: legacyRec.sampleName,
      legacyRecord: legacyRec,
    };
  }

  const activeBuf = activeSampleBuffers.get(sampleName);
  if (activeBuf) {
    return {
      sourceLayer: '01_raw_source',
      rawSampleName: sampleName,
      rawBuffer: activeBuf,
      fallbackFromActiveBuffer: true,
    };
  }

  return null;
}
