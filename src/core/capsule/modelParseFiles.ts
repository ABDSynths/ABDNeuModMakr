// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule model parse file resolution
// ─────────────────────────────────────────────────────────

import type { CapsuleExtractionState } from './entryRouting.ts';

/**
 * Determine the files to pass to `parseModelFileSet`.
 * Never mixes `02_legacy_original` with `04_classic_enhanced`.
 */
export function resolveModelParseFiles(
  state: CapsuleExtractionState,
  isTimeCapsule: boolean
): { name: string; data: Uint8Array }[] {
  if (state.topLevelModelFiles.length > 0 || !isTimeCapsule) {
    return state.topLevelModelFiles;
  }

  const slotPrefix = state.manifest
    ? `Models/${String(state.manifest.slot).padStart(3, '0')}.model/`
    : 'Models/001.model/';
  const sourceClassic =
    state.classicEnhancedFiles.length > 0
      ? state.classicEnhancedFiles
      : state.legacyOriginalFiles;

  const modelParseFiles = sourceClassic.map((cf) => ({
    name: `${slotPrefix}${cf.name}`,
    data: cf.data,
  }));

  if (state.extendedModelJson) {
    modelParseFiles.push({
      name: 'Modern/model.nmmodel',
      data: new TextEncoder().encode(state.extendedModelJson),
    });
  }

  return modelParseFiles;
}
