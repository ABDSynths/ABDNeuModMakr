// ─────────────────────────────────────────────────────────
// Preflight gate — adaptador del preflight de lote
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';
import type { BatchPreflightSummary } from '../../core/batch/preflight.ts';
import { MUSICIAN_TERMS } from './terms.ts';
import type { CommonPreflightChangeItem, CommonPreflightGateModel, CommonPreflightSeverity } from './types.ts';

export function fromBatchPreflightSummary(
  summary: BatchPreflightSummary
): CommonPreflightGateModel {
  const isEs = getAppLocale() === 'es';
  const canContinue = summary.selectedCount > 0;
  const skippedCount = summary.totalDiscovered - summary.selectedCount;
  const statusSeverity: CommonPreflightSeverity = !canContinue
    ? 'error'
    : skippedCount > 0
      ? 'warn'
      : 'ok';

  const statusTitle = !canContinue
    ? isEs
      ? 'Ningún modelo seleccionado para procesar'
      : 'No models selected for processing'
    : isEs
      ? `Listo para sintetizar ${summary.selectedCount} de ${summary.totalDiscovered} modelo(s)`
      : `Ready to synthesize ${summary.selectedCount} of ${summary.totalDiscovered} model(s)`;

  const statusMeta = isEs
    ? `${summary.selectedCount} modelos · ${summary.totalFiles} archivos · ~${summary.estimatedDurationSec}s`
    : `${summary.selectedCount} models · ${summary.totalFiles} files · ~${summary.estimatedDurationSec}s`;

  const statusSummary = !canContinue
    ? isEs
      ? 'Marca al menos un modelo en la tabla inferior o vuelve al paso anterior para ajustar el origen.'
      : 'Select at least one model in the table below or go back to the previous step to adjust the source.'
    : isEs
      ? `Se compilarán ${summary.selectedCount} instrumentos hacia ${summary.executionProfile.destinationLabel} (${summary.executionProfile.destinationPathOrName}).`
      : `Will compile ${summary.selectedCount} instruments to ${summary.executionProfile.destinationLabel} (${summary.executionProfile.destinationPathOrName}).`;

  const changes: CommonPreflightChangeItem[] = [];
  if (canContinue) {
    changes.push(
      {
        severity: 'info',
        title: isEs
          ? `Modo y formato de salida: ${summary.executionProfile.workingModeLabel}`
          : `Output mode & format: ${summary.executionProfile.workingModeLabel}`,
        categoryTag: isEs ? 'formato' : 'format',
        severityTag: 'info',
        description: isEs
          ? `Perfil de exportación activo: ${summary.executionProfile.targetFormatLabel}.`
          : `Active export profile: ${summary.executionProfile.targetFormatLabel}.`,
        adaptation: isEs
          ? `Cada candidato se escribirá en ${summary.executionProfile.destinationLabel} (${summary.executionProfile.destinationPathOrName}).`
          : `Each candidate will be written to ${summary.executionProfile.destinationLabel} (${summary.executionProfile.destinationPathOrName}).`,
      },
      {
        severity: 'info',
        title: isEs
          ? `Motor espectral y asistencia: ${summary.executionProfile.dspAlgorithmLabel}`
          : `Spectral engine & assistance: ${summary.executionProfile.dspAlgorithmLabel}`,
        categoryTag: isEs ? 'motor' : 'engine',
        severityTag: 'info',
        description: isEs
          ? `Motor IA: ${summary.executionProfile.aiEngineLabel} · Complejidad: ${summary.executionProfile.complexityLabel}.`
          : `AI Engine: ${summary.executionProfile.aiEngineLabel} · Complexity: ${summary.executionProfile.complexityLabel}.`,
        adaptation: isEs
          ? `Duración estimada del lote: ~${summary.estimatedDurationSec} segundos para ${summary.totalFiles} muestra(s).`
          : `Estimated batch duration: ~${summary.estimatedDurationSec} seconds for ${summary.totalFiles} sample(s).`,
      }
    );

    if (summary.executionProfile.slicerProfileLabel) {
      changes.push({
        severity: 'info',
        title: isEs
          ? 'Segmentación automática de transitorios (AutoSlicer)'
          : 'Automatic transient segmentation (AutoSlicer)',
        categoryTag: 'slicer',
        severityTag: isEs ? 'ajuste' : 'adjustment',
        description: isEs
          ? `Perfil de corte activo: ${summary.executionProfile.slicerProfileLabel}.`
          : `Active slicing profile: ${summary.executionProfile.slicerProfileLabel}.`,
        adaptation: isEs
          ? 'Cada archivo se troceará en el cruce por cero y se mapeará automáticamente a zonas MIDI.'
          : 'Each file will be sliced at zero-crossings and automatically mapped to MIDI zones.',
      });
    }

    if (skippedCount > 0) {
      changes.push({
        severity: 'warn',
        title: isEs
          ? `${skippedCount} candidato(s) desmarcado(s) se omitirán`
          : `${skippedCount} unchecked candidate(s) will be skipped`,
        categoryTag: isEs ? 'selección' : 'selection',
        severityTag: isEs ? 'ajuste' : 'adjustment',
        description: isEs
          ? `Has seleccionado ${summary.selectedCount} de los ${summary.totalDiscovered} candidatos descubiertos.`
          : `You have selected ${summary.selectedCount} of ${summary.totalDiscovered} discovered candidates.`,
        adaptation: isEs
          ? 'Solo se procesarán las filas marcadas en la tabla inferior.'
          : 'Only checked rows in the table below will be processed.',
      });
    }
  }

  return {
    kind: 'batch',
    sectionTitle: MUSICIAN_TERMS.preflightBatch,
    statusSeverity,
    statusTitle,
    statusMeta,
    statusSummary,
    changesHeading: isEs
      ? `Qué voy a cambiar (${changes.length})`
      : `What will be changed (${changes.length})`,
    emptyChangesText: isEs
      ? 'Selecciona al menos un modelo para ver las adaptaciones del lote.'
      : 'Select at least one model to view batch adaptations.',
    changes,
    adjustLabel: isEs ? 'Ajustar origen' : 'Adjust source',
    continueLabel: isEs
      ? `Continuar y procesar (${summary.selectedCount})`
      : `Continue & process (${summary.selectedCount})`,
    canContinue,
  };
}

/**
 * Renders the unified visual preflight block (`.preflight-status` + `.preflight-issues`)
 * shared across Import, Batch, and Export modals.
 */

