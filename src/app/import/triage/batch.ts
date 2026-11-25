// ─────────────────────────────────────────────────────────
// Triage — lote de entidades seleccionadas (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { extractFolderFilesToCandidates } from '../../../core/batch/FolderBatchExtractor';
import { extractSf2PresetsToCandidates } from '../../../core/batch/Sf2BatchExtractor';
import type { BatchModelCandidate } from '../../../core/batch/types';
import { toast } from '../../../ui/notify';
import type { DiscoveredSamplerItem } from '../../../formats/MultiAssetDiscovery.ts';
import {
  extractTriageDefinitionCandidates,
  partitionTriageSelection,
  type TriageExpandedFile,
} from '../../triageGate.ts';
import type { TriageOpsContext } from '../types.ts';

export async function processTriageBatch(
  ui: TriageOpsContext,
  selected: DiscoveredSamplerItem[],
  byPath: Map<string, TriageExpandedFile>,
  sourceLabel: string
): Promise<void> {
  const part = partitionTriageSelection(selected, byPath);
  const candidates: BatchModelCandidate[] = [];
  for (const sf2 of part.sf2Blobs) {
    try {
      const base = (sf2.name.split('/').pop() ?? sf2.name).replace(/\.[^.]+$/, '');
      candidates.push(...extractSf2PresetsToCandidates(sf2.buffer, { soundFontName: base }));
    } catch (err) {
      ui.ctx.log(
        `${sourceLabel}: could not read "${sf2.name}" presets (${err instanceof Error ? err.message : String(err)}).`
      );
    }
  }
  if (part.audioInputs.length > 0) {
    try {
      candidates.push(
        ...extractFolderFilesToCandidates(part.audioInputs, {
          defaultOriginName: `${sourceLabel} (triage)`,
        })
      );
    } catch (err) {
      ui.ctx.log(
        `${sourceLabel}: could not group triage audio (${err instanceof Error ? err.message : String(err)}).`
      );
    }
  }
  let remainingSkipped = part.skipped;
  if (part.skipped.length > 0) {
    const defResult = await extractTriageDefinitionCandidates(part.skipped, byPath);
    if (defResult.candidates.length > 0) {
      candidates.push(...defResult.candidates);
    }
    remainingSkipped = defResult.unparseable;
  }
  if (candidates.length === 0) {
    toast('Nothing batch-processable in the selection — use Universal Import (Ctrl+I) for these formats.', 'warning');
    return;
  }
  if (remainingSkipped.length > 0) {
    const kinds = [...new Set(remainingSkipped.map((s) => s.formatLabel))].join(', ');
    toast(
      `Skipped ${remainingSkipped.length} (${kinds}): batch takes audio packs and SF2 — the rest go via Universal Import (Ctrl+I).`,
      'warning'
    );
  }
  if (ui.ctx.onOpenBatchProcessorWithCandidates) {
    ui.ctx.onOpenBatchProcessorWithCandidates(candidates, `${sourceLabel} (triage)`);
  } else {
    ui.ctx.onOpenBatchProcessor?.();
  }
}
