// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: transiciones de estado de inspección
// ─────────────────────────────────────────────────────────

import {
  sfPackPasswordFailureMessage,
  type SfPackPasswordFailure,
} from '../../../core/import/sfpackPasswordFailure.ts';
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

export function applyInspectionFailure(host: ImportModalHost, message: string): void {
  host.isInspecting = false;
  host.inspectionError = message;
  host.render();
}

export function applyInspectionError(host: ImportModalHost, err: unknown): void {
  applyInspectionFailure(host, err instanceof Error ? err.message : String(err));
}

/**
 * Cancelar o agotar intentos deja un banner inline persistente (el toast se
 * pierde), y el mensaje sale del mismo texto que el aviso.
 */
export function applySfPackPasswordFailure(
  host: ImportModalHost,
  reason: SfPackPasswordFailure,
  isEs: boolean
): void {
  applyInspectionFailure(host, sfPackPasswordFailureMessage(reason, isEs));
}
