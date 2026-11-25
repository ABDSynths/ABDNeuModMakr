// ─────────────────────────────────────────────────────────
// Preflight gate — modelo unificado de la compuerta
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

export type CommonPreflightKind = 'import' | 'batch' | 'export';
export type CommonPreflightSeverity = 'ok' | 'warn' | 'error';
export type CommonPreflightCardSeverity = 'error' | 'warn' | 'info';

export interface CommonPreflightChangeItem {
  severity: CommonPreflightCardSeverity;
  title: string;
  categoryTag: string;
  severityTag: string;
  description: string;
  adaptation: string;
}

export interface CommonPreflightGateModel {
  kind: CommonPreflightKind;
  sectionTitle: string;
  statusSeverity: CommonPreflightSeverity;
  statusTitle: string;
  statusMeta: string;
  statusSummary: string;
  changesHeading: string;
  emptyChangesText: string;
  changes: CommonPreflightChangeItem[];
  adjustLabel: string;
  continueLabel: string;
  canContinue: boolean;
}

export interface ImportAdaptationSelections {
  autoExtendOuterZones: boolean;
  adaptVelocityLayers: boolean;
  switchToExtendedMode: boolean;
}

/**
 * Adapts an `ImportPreflightReport` into the unified `CommonPreflightGateModel`.
 */

export interface RawSamplerFormatMetaInfo {
  title: string;
  description: string;
  extension: string;
}

/**
 * Adapts a `RawSamplerPreflightReport` into the unified `CommonPreflightGateModel`.
 */

