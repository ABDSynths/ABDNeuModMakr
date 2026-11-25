// ─────────────────────────────────────────────────────────
// Triage — puerta de contenido mixto (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { MultiAssetTriageModal } from '../../../ui/MultiAssetTriageModal';
import {
  discoverTriageReport,
  indexTriageBuffers,
  shouldOpenTriageGate,
  type TriageExpandedFile,
} from '../../triageGate.ts';
import type { TriageOpsContext } from '../types.ts';
import { processTriageBatch } from './batch.ts';
import { importTriageSingle } from './single.ts';

// ─────────────────────────────────────────────────────────
// Fase 35 — mixed-content triage gate (folder / multi-file / .zip).
// Genuinely mixed content opens the MultiAssetTriageModal instead of
// letting the single-format ladders below silently drop non-winning kinds.
// ─────────────────────────────────────────────────────────
export async function maybeOpenTriageGate(
  ui: TriageOpsContext,
  expanded: TriageExpandedFile[],
  sourceLabel: string,
  audioMode: 'samples' | 'by-name',
  preferredKind: 'audio' | 'model'
): Promise<boolean> {
  if (expanded.length < 2) return false;
  const report = await discoverTriageReport(expanded, sourceLabel);
  if (!report || !shouldOpenTriageGate(report)) return false;
  const byPath = indexTriageBuffers(expanded);
  const triage = new MultiAssetTriageModal();
  triage.open({
    sourceName: sourceLabel,
    discoveryReport: report,
    onImportSingle: (item) => {
      void importTriageSingle(ui, item, byPath, sourceLabel, audioMode, preferredKind);
    },
    onProcessBatch: (selected) => {
      void processTriageBatch(ui, selected, byPath, sourceLabel);
    },
    onCancel: () => {
      ui.ctx.log(`${sourceLabel}: triage dismissed — no files imported.`);
    },
  });
  ui.ctx.log(
    `${sourceLabel}: mixed content detected (${report.items.length} entities, ${new Set(report.items.map((it) => it.format)).size} formats) — triage gate opened.`
  );
  return true;
}
