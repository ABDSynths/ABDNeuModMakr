// ─────────────────────────────────────────────────────────
// Preflight gate — adaptador del preflight de importación
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';
import type { ImportPreflightReport } from '../../core/import/importPreflight.ts';
import type { ParsedSamplerPreset } from '../../core/import/rawSamplerParsers.ts';
import type { WorkingMode } from '../../core/types.ts';
import { MUSICIAN_TERMS } from './terms.ts';
import type { CommonPreflightChangeItem, CommonPreflightGateModel, CommonPreflightSeverity, ImportAdaptationSelections } from './types.ts';

export function fromImportPreflightReport(
  report: ImportPreflightReport,
  preset: ParsedSamplerPreset,
  currentMode: WorkingMode,
  selections?: ImportAdaptationSelections
): CommonPreflightGateModel {
  const isEs = getAppLocale() === 'es';
  const hasErrors = !report.canImport || report.issues.some((i) => i.severity === 'error');
  const hasWarnings = report.issues.some((i) => i.severity === 'warning');
  const statusSeverity: CommonPreflightSeverity = hasErrors
    ? 'error'
    : hasWarnings
      ? 'warn'
      : 'ok';

  const statusTitle = hasErrors
    ? isEs
      ? 'No se puede importar directamente — revisa los bloqueos'
      : 'Cannot import directly — review blocking issues'
    : hasWarnings
      ? isEs
        ? 'Listo para importar con adaptaciones automáticas'
        : 'Ready to import with automatic adaptations'
      : isEs
        ? 'Compatible al 100 % sin cambios forzados'
        : '100% compatible with no forced changes';

  const statusMeta = isEs
    ? `${report.totalRegions} zonas · ${report.totalAudioFiles} muestras · Teclas ${report.keyRange.minKey}–${report.keyRange.maxKey} · ${report.maxVelocityLayers} capa(s) vel.`
    : `${report.totalRegions} zones · ${report.totalAudioFiles} samples · Keys ${report.keyRange.minKey}–${report.keyRange.maxKey} · ${report.maxVelocityLayers} vel. layer(s)`;

  const effectiveMode =
    selections?.switchToExtendedMode || currentMode === 'extended' ? 'Extended' : 'Classic';
  const statusSummary = hasErrors
    ? isEs
      ? `El archivo "${report.presetName}" (${report.formatLabel}) requiere atención antes de cargarse en la sesión.`
      : `File "${report.presetName}" (${report.formatLabel}) requires attention before loading into the session.`
    : isEs
      ? `Se importará "${report.presetName}" (${report.formatLabel}) hacia el modelo "${preset.modelName}" en modo ${effectiveMode} (Set #${preset.suggestedParameterSet} · ${preset.detectedCategory}).`
      : `Will import "${report.presetName}" (${report.formatLabel}) into model "${preset.modelName}" in ${effectiveMode} mode (Set #${preset.suggestedParameterSet} · ${preset.detectedCategory}).`;

  const changes: CommonPreflightChangeItem[] = [];
  for (const iss of report.issues) {
    if (iss.code === 'WARN_KEYBED_GAPS' && selections && report.canImport) {
      if (selections.autoExtendOuterZones) {
        changes.push({
          severity: 'info',
          title: isEs
            ? 'Extensión de zonas extremas hasta MIDI 0..127'
            : 'Outer zone extension to MIDI 0..127',
          categoryTag: 'coverage',
          severityTag: isEs ? 'activo' : 'active',
          description: isEs
            ? `El rango original (${report.keyRange.minKey}..${report.keyRange.maxKey}) deja notas extremas sin cubrir (${report.keyRange.uncoveredLowNotes + report.keyRange.uncoveredHighNotes} notas).`
            : `Original range (${report.keyRange.minKey}..${report.keyRange.maxKey}) leaves extreme notes uncovered (${report.keyRange.uncoveredLowNotes + report.keyRange.uncoveredHighNotes} notes).`,
          adaptation:
            effectiveMode === 'Classic'
              ? isEs
                ? 'Obligatorio en Modo Classic Cromático (map.script): se estirarán la primera y última zona para cubrir de C-2 (0) a G8 (127) sin huecos.'
                : 'Required in Chromatic Classic Mode (map.script): first and last zones will be stretched to cover C-2 (0) to G8 (127) without gaps.'
              : isEs
                ? 'Se estirarán opcionalmente los límites de la primera y última zona para cubrir de C-2 (0) a G8 (127).'
                : 'First and last zone boundaries will optionally be stretched to cover C-2 (0) to G8 (127).',
        });
      } else {
        changes.push({
          severity: effectiveMode === 'Classic' && !/drum|kit|perc/i.test(preset.detectedCategory || '') ? 'warn' : 'info',
          title: iss.title,
          categoryTag: 'coverage',
          severityTag: isEs ? 'rango original' : 'original range',
          description: iss.description,
          adaptation: isEs
            ? `Se conservará el rango original (${report.keyRange.minKey}..${report.keyRange.maxKey}) sin forzar la extensión de las notas extremas.`
            : `Original range (${report.keyRange.minKey}..${report.keyRange.maxKey}) will be preserved without forcing outer note extension.`,
        });
      }
      continue;
    }
    changes.push({
      severity: iss.severity === 'error' ? 'error' : iss.severity === 'warning' ? 'warn' : 'info',
      title: iss.title,
      categoryTag: iss.category,
      severityTag:
        iss.severity === 'error'
          ? isEs
            ? 'bloqueo'
            : 'blocker'
          : iss.severity === 'warning'
            ? isEs
              ? 'ajuste'
              : 'adjustment'
            : 'info',
      description: iss.description,
      adaptation: iss.resolutionText,
    });
  }

  if (selections && report.canImport) {
    if (selections.switchToExtendedMode && currentMode !== 'extended') {
      changes.push({
        severity: 'info',
        title: isEs
          ? 'Cambio automático de la sesión a modo Extended'
          : 'Automatic session switch to Extended mode',
        categoryTag: 'velocity',
        severityTag: isEs ? 'activo' : 'active',
        description: isEs
          ? `El instrumento contiene hasta ${report.maxVelocityLayers} capas de velocidad.`
          : `The instrument contains up to ${report.maxVelocityLayers} velocity layers.`,
        adaptation: isEs
          ? 'La sesión pasará a modo Extended (Regiones 2D) para conservar todas las capas sin plegarlas.'
          : 'Session will switch to Extended mode (2D Regions) to preserve all layers without folding.',
      });
    } else if (selections.adaptVelocityLayers && report.maxVelocityLayers > 2 && currentMode === 'classic') {
      changes.push({
        severity: 'warn',
        title: isEs
          ? 'Plegado de capas de velocidad a Classic (2 capas)'
          : 'Velocity layer folding to Classic (2 layers)',
        categoryTag: 'velocity',
        severityTag: isEs ? 'activo' : 'active',
        description: isEs
          ? `El formato Classic soporta 2 capas de velocidad (Low 1..63, High 64..127) frente a las ${report.maxVelocityLayers} del origen.`
          : `Classic format supports 2 velocity layers (Low 1..63, High 64..127) versus ${report.maxVelocityLayers} in the source.`,
        adaptation: isEs
          ? 'Se proyectarán las capas más suave y más fuerte con compensación automática de ganancia.'
          : 'Softest and loudest layers will be projected with automatic gain compensation.',
      });
    }
  }

  return {
    kind: 'import',
    sectionTitle: MUSICIAN_TERMS.preflightImport,
    statusSeverity,
    statusTitle,
    statusMeta,
    statusSummary,
    changesHeading:
      changes.length === 0
        ? isEs
          ? 'Sin adaptaciones necesarias'
          : 'No adaptations required'
        : isEs
          ? `Qué voy a cambiar (${changes.length})`
          : `What will be changed (${changes.length})`,
    emptyChangesText: isEs
      ? 'No hay que tocar nada: todas las zonas, capas de velocidad y muestras entran tal cual en la sesión.'
      : 'No changes needed: all zones, velocity layers, and samples enter the session as-is.',
    changes,
    adjustLabel: isEs ? 'Ajustar / Elegir otro archivo' : 'Adjust / Choose another file',
    continueLabel: isEs ? 'Continuar e importar' : 'Continue & import',
    canContinue: report.canImport,
  };
}

