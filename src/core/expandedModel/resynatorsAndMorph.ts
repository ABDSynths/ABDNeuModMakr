import type {
  AxionikMorphSpace,
  AxionikResonatorShapers,
  AxionikResynatorV2,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { deriveResonatorShapersFromDescriptors } from './shapersAndBark.ts';
import { clamp, roundTo, type ExpandedModelWriterInput } from './types.ts';

export function buildExpandedResynators(
  input: ExpandedModelWriterInput
): AxionikResynatorV2[] {
  const uiSurfCfg = input.processConfig.unifiedSurfaceConfig;
  const baseShapers = input.acousticDescriptors
    ? deriveResonatorShapersFromDescriptors(input.acousticDescriptors)
    : undefined;
  const derivedShapers: AxionikResonatorShapers | undefined =
    baseShapers || uiSurfCfg
      ? {
          ...baseShapers,
          ...(typeof uiSurfCfg?.inharmonicityB === 'number'
            ? { inharmonicityB: roundTo(clamp(uiSurfCfg.inharmonicityB, 0, 0.05), 5) }
            : {}),
          ...(typeof uiSurfCfg?.parity === 'number'
            ? { parity: roundTo(clamp(uiSurfCfg.parity, -1, 1), 3) }
            : {}),
          ...(typeof uiSurfCfg?.residualMix === 'number'
            ? { residualMix: roundTo(clamp(uiSurfCfg.residualMix, 0, 1), 3) }
            : {}),
          ...(typeof uiSurfCfg?.formantLock01 === 'number'
            ? { formantPreserve: roundTo(clamp(uiSurfCfg.formantLock01, 0, 1), 3) }
            : {}),
        }
      : undefined;

  if (input.resynators && input.resynators.length > 0) {
    return input.resynators.map((r) => ({
      ...r,
      params: { ...r.params },
      ...(r.shapers
        ? { shapers: { ...r.shapers } }
        : derivedShapers
          ? { shapers: { ...derivedShapers } }
          : {}),
    }));
  }

  if (!derivedShapers) return [];

  return [
    {
      id: 'R1',
      version: 2,
      model: 'resonator-hd',
      params: {
        ...(typeof uiSurfCfg?.attackShorten01 === 'number'
          ? { attackShorten01: roundTo(clamp(uiSurfCfg.attackShorten01, 0, 1), 3) }
          : {}),
        ...(typeof uiSurfCfg?.releaseExtendSec === 'number'
          ? { releaseExtendSec: roundTo(clamp(uiSurfCfg.releaseExtendSec, 0, 10), 2) }
          : {}),
        ...(uiSurfCfg?.tempoSync
          ? {
              tempoSyncEnabled: uiSurfCfg.tempoSync.enabled ? 1 : 0,
              sourceBpm: clamp(uiSurfCfg.tempoSync.sourceBpm || 120, 20, 300),
              barCount: Math.max(1, Math.round(uiSurfCfg.tempoSync.barCount || 2)),
            }
          : {}),
      },
      shapers: derivedShapers,
    },
  ];
}

export function buildExpandedMorphSpace(
  input: ExpandedModelWriterInput
): AxionikMorphSpace | undefined {
  if (input.morphSpace) {
    const morphSpace: AxionikMorphSpace = {
      dims: input.morphSpace.dims,
      points: input.morphSpace.points.map((p) => ({ ...p })),
      latentRef: input.morphSpace.latentRef
        ? { ...input.morphSpace.latentRef }
        : input.latentRef
          ? { ...input.latentRef }
          : undefined,
    };
    if (!morphSpace.latentRef && input.latentRef) {
      morphSpace.latentRef = { ...input.latentRef };
    }
    return morphSpace;
  }
  if (input.latentRef) {
    return {
      dims: 2,
      points: [],
      latentRef: { ...input.latentRef },
    };
  }
  return undefined;
}
