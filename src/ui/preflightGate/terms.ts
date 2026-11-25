// ─────────────────────────────────────────────────────────
// Preflight gate — términos musicales canónicos
// Texto movido tal cual desde preflightGateView.ts (oleada 2V).
// ─────────────────────────────────────────────────────────

import { getAppLocale } from '../../core/i18n.ts';

export const MUSICIAN_TERMS = {
  get preflightImport(): string {
    return getAppLocale() === 'es'
      ? 'Revisión antes de importar (Preflight)'
      : 'Pre-import review (Preflight)';
  },
  get preflightBatch(): string {
    return getAppLocale() === 'es'
      ? 'Revisión antes de procesar el lote (Preflight)'
      : 'Pre-batch review (Preflight)';
  },
  get preflightExport(): string {
    return getAppLocale() === 'es'
      ? 'Revisión antes de exportar (Preflight)'
      : 'Pre-export review (Preflight)';
  },
  get noisePrint(): string {
    return getAppLocale() === 'es'
      ? 'Huella de ruido de esta grabación (Noise Print)'
      : 'Noise print of this recording (Noise Print)';
  },
  get zcSnap(): string {
    return getAppLocale() === 'es'
      ? 'Ajustar cortes al cruce por cero (zc-snap)'
      : 'Snap cuts to zero-crossing (zc-snap)';
  },
  get bwe(): string {
    return getAppLocale() === 'es'
      ? 'Reconstructor de agudos (BWE)'
      : 'High-frequency reconstructor (BWE)';
  },
};

