// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule reader & extractor
// ─────────────────────────────────────────────────────────

import type { ExtractedTimeCapsule } from './types.ts';
import { expandCapsuleContainers } from './zipExpansion.ts';
import {
  createCapsuleExtractionState,
  routeCapsuleEntry,
  type CapsuleExtractionState,
} from './entryRouting.ts';
import { resolveModelParseFiles } from './modelParseFiles.ts';
import { adoptCoverArtworkIntoManifest } from './coverAdoption.ts';

function detectTimeCapsule(state: CapsuleExtractionState): boolean {
  return (
    state.manifest !== null ||
    state.provenance !== null ||
    state.rawSourceSamples.size > 0 ||
    state.legacyOriginalFiles.length > 0 ||
    state.enhancedAudioSamples.size > 0 ||
    state.classicEnhancedFiles.length > 0 ||
    state.extendedModelJson !== null ||
    state.expandedModelV2Json !== null
  );
}

/**
 * Expands any `.zip` / `.nmpack` archives in `inputFiles` and extracts the 5 Time Capsule layers
 * alongside standard model files so `parseModelFileSet` never mixes `02_legacy_original` with
 * `04_classic_enhanced`.
 */
export async function extractTimeCapsuleFromFiles(
  inputFiles: readonly { name: string; data: Uint8Array }[]
): Promise<ExtractedTimeCapsule> {
  const expanded = await expandCapsuleContainers(inputFiles);
  const state = createCapsuleExtractionState();
  for (const f of expanded) {
    routeCapsuleEntry(state, f);
  }

  const isTimeCapsule = detectTimeCapsule(state);
  const modelParseFiles = resolveModelParseFiles(state, isTimeCapsule);
  const manifest = adoptCoverArtworkIntoManifest(state.manifest, state.coverWebpBytes);

  return {
    isTimeCapsule,
    manifest,
    expandedFiles: expanded,
    provenance: state.provenance,
    rawSourceSamples: state.rawSourceSamples,
    legacyOriginalFiles: state.legacyOriginalFiles,
    enhancedAudioSamples: state.enhancedAudioSamples,
    classicEnhancedFiles: state.classicEnhancedFiles,
    extendedModelJson: state.extendedModelJson,
    expandedModelV2Json: state.expandedModelV2Json,
    coverWebpBytes: state.coverWebpBytes,
    modelParseFiles,
  };
}
