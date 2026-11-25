// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: resumen del modelo activo
// ─────────────────────────────────────────────────────────

import type { CoverModalHost, CoverModelSummary } from './types.ts';

/** Deriva el resumen del modelo una sola vez para render, prompt y generación. */
export function readCoverContext(host: CoverModalHost): CoverModelSummary {
  const config = host.context.getConfig();
  const modelName = config.modelName || 'NewModel';
  return {
    modelName,
    expandedName: config.expandedName || modelName,
    parameterSet: config.parameterSet ?? 0,
    category: config.extendedMetadata?.category ?? 'Synthesizer',
    sampleNames: host.context.getSampleNames ? host.context.getSampleNames() : [],
  };
}
