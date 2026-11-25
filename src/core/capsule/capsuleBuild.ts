// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule builder orchestrator
// Builds the 5-Layer entries, `manifest.json`, and `provenance.json`.
// ─────────────────────────────────────────────────────────

import type { ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import type { BuiltTimeCapsule, TimeCapsuleBuildInput } from './types.ts';
import { ALL_CAPSULE_LAYERS } from './types.ts';
import { createCapsuleBuildContext } from './buildContext.ts';
import { buildLayerEntries } from './layerEntries.ts';
import { computeLayerStats } from './layerStats.ts';
import { buildCapsuleProvenance } from './provenance.ts';
import { buildCapsuleManifest } from './manifest.ts';
import { buildCompatibilityEntries } from './compatibilityEntries.ts';

/**
 * Builds the 5-Layer Time Capsule entries, `manifest.json`, and `provenance.json`.
 */
export function buildTimeCapsuleEntries(input: TimeCapsuleBuildInput): BuiltTimeCapsule {
  const ctx = createCapsuleBuildContext(input);
  const layerEntries = buildLayerEntries(input, ctx);
  const stats = computeLayerStats(layerEntries, ctx.nowIso);
  const provenance = buildCapsuleProvenance(input, stats, ctx);
  const manifest = buildCapsuleManifest(input, stats, ctx);

  const entries: ZipEntryInput[] = [
    {
      path: 'manifest.json',
      data: JSON.stringify(manifest, null, 2),
    },
    {
      path: 'provenance.json',
      data: JSON.stringify(provenance, null, 2),
    },
  ];

  for (const layerId of ALL_CAPSULE_LAYERS) {
    entries.push(...layerEntries[layerId]);
  }
  entries.push(...buildCompatibilityEntries(input, ctx));

  return { entries, manifest, provenance };
}
