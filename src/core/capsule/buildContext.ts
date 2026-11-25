// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule build context
// Normaliza slot, nombres MName/Modelo, capas y el JSON `.nmmodel`.
// ─────────────────────────────────────────────────────────

import { createDefaultArticulation, syncExtendedRegionsFromClassicZones } from '../extendedAdapter.ts';
import { dataUrlToWebpBytes } from '../coverArtwork.ts';
import type { ExtendedRegion, ProcessConfig, SynthArticulationConfig } from '../types.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

export interface CapsuleBuildContext {
  nowIso: string;
  slot: number;
  slotStr: string;
  fullName: string;
  legacyMName: string;
  extRegions: ExtendedRegion[];
  articulation: SynthArticulationConfig;
  coverArtwork: NonNullable<ProcessConfig['coverArtwork']> | null;
  coverWebpBytes: Uint8Array | null;
  nmModelJson: string;
}

export function createCapsuleBuildContext(input: TimeCapsuleBuildInput): CapsuleBuildContext {
  const nowIso = new Date().toISOString();
  const slot = Math.max(0, Math.min(511, Math.round(input.slot)));
  const slotStr = String(slot).padStart(3, '0');
  const fullName =
    (input.processConfig.expandedName || input.modelName || input.processConfig.modelName || 'UNTITLED').trim();
  const legacyMName =
    (input.processConfig.modelName || fullName).trim().slice(0, 11) || 'UNTITLED';
  const extRegions =
    input.extendedRegions && input.extendedRegions.length > 0
      ? input.extendedRegions
      : syncExtendedRegionsFromClassicZones(input.zones);
  const articulation = input.articulation ?? createDefaultArticulation();

  const coverArtwork =
    input.processConfig.workingMode === 'extended'
      ? (input.processConfig.coverArtwork ?? null)
      : null;
  let coverWebpBytes: Uint8Array | null = null;
  if (coverArtwork && coverArtwork.webpDataUrl) {
    try {
      coverWebpBytes = dataUrlToWebpBytes(coverArtwork.webpDataUrl);
    } catch {
      coverWebpBytes = null;
    }
  }

  const nmModelJson =
    input.neuronikModelJson ??
    JSON.stringify(
      {
        version: 2,
        schemaVersion: '2.1',
        targetFormat: 'modern-neural',
        name: fullName,
        slot,
        zoneCount: input.zones.length,
        parameterSet: input.processConfig.parameterSet,
        complexity: input.processConfig.complexity,
        dspAlgorithm: input.processConfig.dspAlgorithm ?? 'legacy',
        hasCoverArtwork: coverWebpBytes !== null,
      },
      null,
      2
    );

  return {
    nowIso,
    slot,
    slotStr,
    fullName,
    legacyMName,
    extRegions,
    articulation,
    coverArtwork,
    coverWebpBytes,
    nmModelJson,
  };
}
