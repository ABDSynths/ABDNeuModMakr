// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule provenance (anti-photocopy lineage)
// ─────────────────────────────────────────────────────────

import type { ModelProvenance, ProvenanceStep } from '../types.ts';
import type { CapsuleLayerStatsSummary } from './layerStats.ts';
import type { CapsuleBuildContext } from './buildContext.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

export function buildCapsuleProvenance(
  input: TimeCapsuleBuildInput,
  stats: CapsuleLayerStatsSummary,
  ctx: CapsuleBuildContext
): ModelProvenance {
  const hasRaw = stats.layerStats['01_raw_source'].present;
  const hasLegacy = stats.layerStats['02_legacy_original'].present;
  const hasEnhanced = stats.layerStats['03_enhanced_audio'].present;

  const primarySourceLayer: '01_raw_source' | '02_legacy_original' = hasRaw
    ? '01_raw_source'
    : hasLegacy
      ? '02_legacy_original'
      : (input.previousProvenance?.primarySourceLayer ?? '01_raw_source');

  const activeAnalysisSourceLayer:
    | '01_raw_source'
    | '02_legacy_original'
    | '03_enhanced_audio' = hasEnhanced ? '03_enhanced_audio' : primarySourceLayer;

  const history: ProvenanceStep[] = [...(input.previousProvenance?.history ?? [])];
  if (input.appendStep) {
    history.push(input.appendStep);
  } else if (history.length === 0) {
    history.push({
      timestamp: ctx.nowIso,
      sourceLayer: activeAnalysisSourceLayer,
      targetLayer: '04_classic_enhanced',
      algorithm: `NAS-${input.processConfig.dspAlgorithm ?? 'legacy'}-c${input.processConfig.complexity}-ps${input.processConfig.parameterSet}`,
      details: `Compiled ${input.zones.length} zone(s) from ${activeAnalysisSourceLayer} without generation loss`,
    });
  }

  return {
    schemaVersion: '1.0',
    slot: ctx.slot,
    modelName: ctx.fullName,
    primarySourceLayer,
    activeAnalysisSourceLayer,
    presentLayers: stats.presentLayers,
    layerStats: stats.layerStats,
    dspAlgorithm: input.processConfig.dspAlgorithm ?? 'legacy',
    masterWavePromoted: hasEnhanced,
    reprocessCount: input.previousProvenance?.reprocessCount ?? 0,
    createdAt: input.previousProvenance?.createdAt ?? ctx.nowIso,
    updatedAt: ctx.nowIso,
    history,
  };
}
