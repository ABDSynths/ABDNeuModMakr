// ─────────────────────────────────────────────────────────
// ImportHandlers — mixed-content triage gate (fachada, oleada 2Z)
// Genuinely mixed content opens the MultiAssetTriageModal instead of letting
// the single-format ladders silently drop non-winning kinds. Los flujos viven
// en ./triage/: puerta, entidad única (SF2 / SFZ / preset universal), lote,
// expansión ZIP con presupuesto acumulado y lectura por FileSystemDirectoryHandle.
// ─────────────────────────────────────────────────────────

export {
  ZipExpansionBudgetError,
  expandNestedZipBuffer,
  maybeOpenTriageGate,
  readMixedDirectoryHandleForTriage,
  type ZipExpansionBudget,
} from './triage/index.ts';
