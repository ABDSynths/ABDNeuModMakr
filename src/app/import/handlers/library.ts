// ─────────────────────────────────────────────────────────
// Import handlers — rescaneo de la carpeta NeuronDB (oleada 2X)
// ─────────────────────────────────────────────────────────

import type { ImportContext, NeuronDbSource } from './types.ts';

/**
 * Rescans the last configured NeuronDB folder without opening a picker.
 * Returns null when no folder was ever configured (the caller should
 * open the configure flow instead). Never touches the editor session:
 * single-model and audio layouts are skipped, only the multi-model
 * library (+ presets) is refreshed.
 */
export async function refreshNeuronDbFolder(
  ctx: ImportContext,
  source: NeuronDbSource | null,
  rescan: (source: NeuronDbSource) => Promise<void>,
  libraryCount: () => number
): Promise<{ models: number; presets: number } | null> {
  if (!source) return null;
  ctx.neuronDb.beginBackgroundScan();
  try {
    await rescan(source);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.log(`Refresh NeuronDB folder error: ${msg}`);
    throw err;
  }
  const bank = await ctx.core.loadBank();
  return { models: libraryCount(), presets: bank.presets.length };
}
