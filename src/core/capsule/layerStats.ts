// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule per-layer stats
// ─────────────────────────────────────────────────────────

import type { ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import type { CapsuleLayerId, CapsuleLayerStats } from '../types.ts';
import { ALL_CAPSULE_LAYERS } from './types.ts';

export interface CapsuleLayerStatsSummary {
  presentLayers: CapsuleLayerId[];
  layerStats: Record<CapsuleLayerId, CapsuleLayerStats>;
}

function byteLengthOf(data: Uint8Array | string): number {
  if (typeof data === 'string') {
    return new TextEncoder().encode(data).byteLength;
  }
  return data.byteLength;
}

export function computeLayerStats(
  layerEntries: Record<CapsuleLayerId, ZipEntryInput[]>,
  nowIso: string
): CapsuleLayerStatsSummary {
  const presentLayers: CapsuleLayerId[] = [];
  const layerStats = {} as Record<CapsuleLayerId, CapsuleLayerStats>;

  for (const layerId of ALL_CAPSULE_LAYERS) {
    const list = layerEntries[layerId];
    const present = list.length > 0;
    let totalBytes = 0;
    for (const item of list) {
      totalBytes += byteLengthOf(item.data);
    }
    if (present) {
      presentLayers.push(layerId);
    }
    layerStats[layerId] = {
      layerId,
      present,
      fileCount: list.length,
      totalBytes,
      updatedAt: present ? nowIso : undefined,
    };
  }

  return { presentLayers, layerStats };
}
