// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Pre-Flight & Batch Pipeline Conditioning Steps
// Orquestador y barrel modularizado bajo `./conditioning/*` (P2.3 Oleada 2C)
// ─────────────────────────────────────────────────────────

import { buildPhase0And1EarlyRows } from './conditioning/checklistPhase0And1EarlyRows.ts';
import { buildPhase1LateRows } from './conditioning/checklistPhase1LateRows.ts';
import { buildPhase2And3Rows } from './conditioning/checklistPhase2And3Rows.ts';
import {
  createDefaultPipelineChecklistSelection,
  type BuildPipelineChecklistInput,
  type PipelineStepDescriptor,
} from './conditioning/typesAndDefaults.ts';

export {
  createDefaultPipelineChecklistSelection,
  type BuildPipelineChecklistInput,
  type PipelineStepDescriptor,
} from './conditioning/typesAndDefaults.ts';
export { applyDynamicBandDeEsserDsp } from './conditioning/deEsserDsp.ts';
export { executeCanonicalPhase1SampleConditioning } from './conditioning/executePhase1Conditioning.ts';
export { generatePipelineModelArtwork } from './conditioning/pipelineArtwork.ts';

/**
 * Builds the canonical 15-step ordered checklist across the 4 phases for both
 * Single-Model (`Generate Neuron Model`) and Batch (`Batch Processor`).
 */
export function buildPipelineChecklistRows(
  input: BuildPipelineChecklistInput
): PipelineStepDescriptor[] {
  const sel =
    input.currentSelection ??
    createDefaultPipelineChecklistSelection({
      workingMode: input.workingMode,
      keyMappingMode: input.keyMappingMode,
      hasLegacyClassicOnlySources: input.hasLegacyClassicOnlySources,
      hasExistingCoverArtwork: input.hasExistingCoverArtwork,
      aiConfig: input.aiConfig,
      dspAlgorithm: input.dspAlgorithm,
      isCloudReady: input.engineCtx.isCloudReady,
      isBridgeConnected: input.engineCtx.isBridgeConnected,
    });

  return [
    ...buildPhase0And1EarlyRows(input, sel),
    ...buildPhase1LateRows(input, sel),
    ...buildPhase2And3Rows(input, sel),
  ];
}
