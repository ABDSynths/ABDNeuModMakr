// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: transiciones de estado de inspección
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import type { ImportPreflightReport } from '../../../core/import/importPreflight.ts';
import type { ImportModalHost } from './types.ts';

export function applyPreflightResult(
  host: ImportModalHost,
  preset: ParsedSamplerPreset,
  report: ImportPreflightReport
): void {
  host.parsedPreset = preset;
  host.preflightReport = report;
  host.optAutoExtend = report.defaultActions.autoExtendOuterZones;
  host.optAdaptVelocity = report.defaultActions.adaptVelocityLayers;
  host.optSwitchToExtended = report.defaultActions.switchToExtendedMode;
}

export function applyInspectionError(host: ImportModalHost, err: unknown): void {
  host.isInspecting = false;
  host.inspectionError = err instanceof Error ? err.message : String(err);
  host.render();
}
