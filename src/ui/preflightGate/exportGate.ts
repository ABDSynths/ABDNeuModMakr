// ─────────────────────────────────────────────────────────
// Preflight gate — adaptador del preflight de exportación
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';
import type { RawExportOptions, RawSamplerPreflightReport } from '../../core/export/rawSamplerTypes.ts';
import { MUSICIAN_TERMS } from './terms.ts';
import type { CommonPreflightChangeItem, CommonPreflightGateModel, CommonPreflightSeverity, RawSamplerFormatMetaInfo } from './types.ts';

export function fromRawSamplerPreflightReport(
  report: RawSamplerPreflightReport,
  meta: RawSamplerFormatMetaInfo,
  options?: Pick<RawExportOptions, 'resolution' | 'sampleRate' | 'normalization' | 'layout'>
): CommonPreflightGateModel {
  const isEs = getAppLocale() === 'es';
  const warnCount = report.summary.warningCount;
  const incompatCount = report.summary.incompatibilityCount;
  const statusSeverity: CommonPreflightSeverity = !report.canExport
    ? 'error'
    : warnCount > 0 || incompatCount > 0
      ? 'warn'
      : 'ok';

  const statusTitle = !report.canExport
    ? isEs
      ? 'Exportación bloqueada — faltan muestras válidas'
      : 'Export blocked — valid samples missing'
    : statusSeverity === 'warn'
      ? isEs
        ? `Exportación lista con ${incompatCount + warnCount} ajuste(s) al formato ${meta.title}`
        : `Export ready with ${incompatCount + warnCount} adjustment(s) for ${meta.title} format`
      : isEs
        ? `Compatible al 100 % con ${meta.title}`
        : `100% compatible with ${meta.title}`;

  const statusMeta = isEs
    ? `${report.totalRegions} regiones · ${report.totalSamples} muestras · Salida ${meta.extension}`
    : `${report.totalRegions} regions · ${report.totalSamples} samples · Output ${meta.extension}`;

  const optSummary = options
    ? ` (${options.resolution}, ${options.sampleRate === 'original' ? (isEs ? 'frecuencia original' : 'original sample rate') : `${options.sampleRate} Hz`})`
    : '';
  const statusSummary = !report.canExport
    ? isEs
      ? 'Asigna al menos una muestra de audio válida a las zonas antes de exportar.'
      : 'Assign at least one valid audio sample to the zones before exporting.'
    : isEs
      ? `Se generará el paquete ${meta.title}${optSummary} aplicando las adaptaciones indicadas abajo.`
      : `Will generate the ${meta.title} package${optSummary} applying the adaptations listed below.`;

  const changes: CommonPreflightChangeItem[] = report.issues.map((iss) => ({
    severity:
      iss.severity === 'incompatibility'
        ? 'error'
        : iss.severity === 'warning'
          ? 'warn'
          : 'info',
    title: iss.title,
    categoryTag: iss.category,
    severityTag:
      iss.severity === 'incompatibility'
        ? isEs
          ? 'límite formato'
          : 'format limit'
        : iss.severity === 'warning'
          ? isEs
            ? 'ajuste'
            : 'adjustment'
          : 'info',
    description: iss.description,
    adaptation: iss.adaptation,
  }));

  return {
    kind: 'export',
    sectionTitle: MUSICIAN_TERMS.preflightExport,
    statusSeverity,
    statusTitle,
    statusMeta,
    statusSummary,
    changesHeading: isEs
      ? `Qué voy a cambiar (${changes.length})`
      : `What will be changed (${changes.length})`,
    emptyChangesText: isEs
      ? 'No hay advertencias ni conversiones forzosas para este formato; se exportará tal cual.'
      : 'No warnings or forced conversions for this format; it will be exported as-is.',
    changes,
    adjustLabel: isEs ? 'Ajustar / Volver' : 'Adjust / Back',
    continueLabel: isEs
      ? `Continuar y exportar ${meta.title}`
      : `Continue & export ${meta.title}`,
    canContinue: report.canExport,
  };
}

/**
 * Adapts a `BatchPreflightSummary` into the unified `CommonPreflightGateModel`.
 */

