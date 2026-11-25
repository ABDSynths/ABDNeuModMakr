// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Extended Region Updates (P1.2 / D4)
//
// Applies N region patches under ONE atomic Undo history snapshot and
// ONE classic projection + markDirty pass (used by handleAutoLoopAllZones).
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion } from '../types.ts';
import type { PipelineContext } from './types.ts';
import {
  cloneExtendedRegion,
  projectExtendedRegionsToClassicZones,
  syncExtendedRegionsFromClassicZones,
} from '../extendedAdapter.ts';
import { clamp } from '../dsp/DspMath.ts';
import { pushHistory } from './sessionHistoryOps.ts';
import { markDirty } from './persistenceOps.ts';

export interface ExtendedRegionBatchPatch {
  regionId: string;
  changes: Partial<ExtendedRegion>;
}

export function updateExtendedRegionsBatch(
  ctx: PipelineContext,
  patches: ReadonlyArray<ExtendedRegionBatchPatch>,
  historyLabel?: string
): ExtendedRegion[] {
  const session = ctx.state.session;
  if (!session) throw new Error('No active session');
  if (patches.length === 0) return [];

  if (!session.extendedRegions || session.extendedRegions.length === 0) {
    session.extendedRegions = syncExtendedRegionsFromClassicZones(session.zones);
  }

  const regions = session.extendedRegions;
  const matched: Array<{ idx: number; changes: Partial<ExtendedRegion> }> = [];
  for (const patch of patches) {
    const idx = regions.findIndex((r) => r.id === patch.regionId);
    if (idx >= 0) matched.push({ idx, changes: patch.changes });
  }
  if (matched.length === 0) return [];

  pushHistory(ctx, historyLabel || `Batch Update ${matched.length} Extended Region(s)`);

  const updatedResults: ExtendedRegion[] = [];
  for (const { idx, changes } of matched) {
    const curr = regions[idx];
    const nextLowKey =
      changes.lowKey !== undefined ? clamp(Math.round(changes.lowKey), 0, 127) : curr.lowKey;
    const nextHighKey =
      changes.highKey !== undefined
        ? clamp(Math.round(changes.highKey), nextLowKey, 127)
        : Math.max(nextLowKey, curr.highKey);
    const nextLowVel =
      changes.lowVel !== undefined ? clamp(Math.round(changes.lowVel), 1, 127) : curr.lowVel;
    const nextHighVel =
      changes.highVel !== undefined
        ? clamp(Math.round(changes.highVel), nextLowVel, 127)
        : Math.max(nextLowVel, curr.highVel);

    const updated: ExtendedRegion = {
      ...curr,
      ...changes,
      id: curr.id,
      lowKey: nextLowKey,
      highKey: nextHighKey,
      rootKey:
        changes.rootKey !== undefined ? clamp(Math.round(changes.rootKey), 0, 127) : curr.rootKey,
      lowVel: nextLowVel,
      highVel: nextHighVel,
      detune:
        changes.detune !== undefined ? clamp(Math.round(changes.detune), -99, 99) : curr.detune,
      volume:
        changes.volume !== undefined ? clamp(Math.round(changes.volume), -32, 12) : curr.volume,
      pan: changes.pan !== undefined ? clamp(Math.round(changes.pan), -50, 50) : curr.pan,
      pitchKeytrack:
        changes.pitchKeytrack !== undefined
          ? clamp(Math.round(changes.pitchKeytrack), 0, 100)
          : curr.pitchKeytrack,
    };
    regions[idx] = updated;
    updatedResults.push(cloneExtendedRegion(updated));
  }

  session.zones = projectExtendedRegionsToClassicZones(regions, session.zones).zones;
  markDirty(ctx);
  return updatedResults;
}
