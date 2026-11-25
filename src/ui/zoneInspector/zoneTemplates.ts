// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Inspector HTML Templates (Barrel Facade)
//
// Re-exports pure HTML builders partitioned under `./templates/*`
// while preserving the historical import contract of callers.
// ─────────────────────────────────────────────────────────

export type {
  GmDrumOptionItem,
  ModelCommonTemplateDeps,
  ModelSubTab,
  RegionLoopTemplateDeps,
  ZoneSampleFormatSummary,
  ZoneTableTemplateOptions,
} from './templates/types.ts';

export {
  basenameOf,
  findZoneIdForRegion,
  formatRegionModeBadge,
  renderGmDrumOptions,
} from './templates/tableHelpers.ts';

export { renderZoneTableRows } from './templates/tableClassicRows.ts';
export { renderExtendedRegionTableRows } from './templates/tableExtendedRows.ts';
export { renderRegionLoopAndExceptionsHtml } from './templates/regionLoopAndExceptions.ts';
export { renderModelCommonSectionsHtml } from './templates/modelCommonSections.ts';
export { renderModelMetadataPaneHtml } from './templates/modelMetadataPane.ts';
