import { getAppLocale, tApp } from '../../core/i18n';
import type { ProcessPanelState, SufficientDataStatus } from './types';

/**
 * Estado de suficiencia de datos que gobierna la CTA de generación.
 * Puro a propósito: la fachada y la suite comparten la misma regla sin DOM.
 */
export function resolveSufficientDataStatus(state: ProcessPanelState): SufficientDataStatus {
  const es = getAppLocale() === 'es';
  if (state.zones.length === 0) {
    return {
      canGenerate: false,
      notice: es ? 'No hay zonas de teclado definidas.' : 'No keyboard zones defined.',
      tooltip: es
        ? 'No se puede generar el modelo: Se requiere al menos una zona de teclado.'
        : 'Cannot generate model: At least one keyboard zone is required.',
    };
  }

  const missingSampleCount = state.zones.filter((z) => !z.sampleLow).length;
  if (missingSampleCount > 0) {
    const notice =
      missingSampleCount === state.zones.length
        ? tApp('processPanel.ctaNoSamplesNotice')
        : es
          ? `Falta muestra de audio en ${missingSampleCount} zona(s).`
          : `${missingSampleCount} zone(s) missing audio sample.`;
    return {
      canGenerate: false,
      notice,
      tooltip: `${es ? 'No se puede generar el modelo' : 'Cannot generate model'}: ${notice}`,
    };
  }

  if (state.coverageErrors.length > 0) {
    const firstError = state.coverageErrors[0];
    return {
      canGenerate: false,
      notice: firstError,
      tooltip: `${es ? 'No se puede generar el modelo' : 'Cannot generate model'}: ${firstError}`,
    };
  }

  const trimmedName = state.currentConfig.modelName.trim();
  if (trimmedName.length === 0) {
    return {
      canGenerate: false,
      notice: es ? 'El nombre del modelo no puede estar vacío.' : 'Model name cannot be blank.',
      tooltip: es
        ? 'No se puede generar el modelo: Indica un nombre válido.'
        : 'Cannot generate model: Please specify a valid model name.',
    };
  }

  const zoneWord = state.zones.length === 1 ? tApp('processPanel.zoneSingular') : tApp('processPanel.zonePlural');
  return {
    canGenerate: true,
    notice: es
      ? `Listo para procesar • ${state.zones.length} ${zoneWord} configurada${state.zones.length === 1 ? '' : 's'}`
      : `Ready to process • ${state.zones.length} ${zoneWord} configured`,
    tooltip: tApp('processPanel.railGenerateTitle'),
  };
}
