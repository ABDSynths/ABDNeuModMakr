// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: términos musicales, ajustes y estado de la IA
// Grano fino de las etiquetas de dominio compartido.
// ─────────────────────────────────────────────────────────

import type { LocaleDict } from '../types.ts';

export const MUSICIAN_TERMS_EN: LocaleDict = {
  preflightImport: 'Pre-import Review (Preflight)',
  preflightBatch: 'Pre-batch Review (Preflight)',
  preflightExport: 'Pre-export Review (Preflight)',
  noisePrint: 'Recording Noise Profile (Noise Print)',
  zcSnap: 'Snap cuts to zero-crossing (zc-snap)',
  bwe: 'Treble Reconstructor (BWE)',
};

export const SETTINGS_EN: LocaleDict = {
  languageSublabel: 'Interface Language / Idioma:',
  langEsLabel: 'Español (ES)',
  langEnLabel: 'English (EN)',
  langChangedToast: 'Interface language set to English (EN)',
};

export const AI_STATUS_EN: LocaleDict = {
  disabledBadge: 'AI: DISABLED (DSP)',
  disabledCardBadge: 'DISABLED · 100% DSP',
  disabledSubtitle: 'AI Assistance disabled (deterministic mathematical engine)',
  disabledTooltip:
    'AI Status: Disabled by configuration (100% deterministic DSP). Click to configure AI engines (Local, Bridge, or Cloud).',
  zeroStagesBadge: 'AI: 0/{total} STAGES (DSP)',
  offlineBadge: 'AI: OFFLINE (DSP)',
  zeroStagesCardBadge: '0/{total} STAGES · 100% DSP',
  offlineCardBadge: 'OFFLINE · 100% DSP',
  zeroStagesSubtitle: 'All pipeline stages are configured in deterministic DSP mode',
  offlineSubtitle: 'No external AI engine connected and 0 AI stages active (100% DSP)',
  zeroStagesTooltip:
    'AI Status: All {total} pipeline stages are in deterministic DSP mode (0/{total} AI stages). Click to enable AI stages.',
  offlineTooltip:
    'AI Status: Not connected to Bridge/Cloud and 0/{total} AI stages active (100% deterministic DSP). Click to configure AI engines.',
  modeBridge: 'BRIDGE',
  modeCloud: 'CLOUD',
  modeLocal: 'LOCAL',
  engineBridge: 'Local Companion Bridge (Python GPU/CPU :7860)',
  engineCloud: 'Cloud BYOK API (Private browser key)',
  engineWebGpu: 'Local Browser (WebGPU / WASM)',
  engineWasm: 'Local Browser (WASM SIMD)',
  engineDsp: 'Local Browser (Deterministic DSP)',
  activeBadge: 'AI: {mode} ({active}/{total})',
  activeTooltip:
    'AI Status: {mode} — {engine}. Active stages: {active}/{total}. No AI action performs silent fallbacks.',
};

export const MUSICIAN_TERMS_ES: LocaleDict = {
  preflightImport: 'Revisión antes de importar (Preflight)',
  preflightBatch: 'Revisión antes de procesar el lote (Preflight)',
  preflightExport: 'Revisión antes de exportar (Preflight)',
  noisePrint: 'Huella de ruido de esta grabación (Noise Print)',
  zcSnap: 'Ajustar cortes al cruce por cero (zc-snap)',
  bwe: 'Reconstructor de agudos (BWE)',
};

export const SETTINGS_ES: LocaleDict = {
  languageSublabel: 'Idioma de la interfaz / Language:',
  langEsLabel: 'Español (ES)',
  langEnLabel: 'English (EN)',
  langChangedToast: 'Idioma de la interfaz cambiado a Español (ES)',
};

export const AI_STATUS_ES: LocaleDict = {
  disabledBadge: 'IA: DESACTIVADA (DSP)',
  disabledCardBadge: 'DESACTIVADA · 100% DSP',
  disabledSubtitle: 'Asistencia IA desactivada (motor matemático determinista)',
  disabledTooltip:
    'Estado IA: Desactivada por configuración (100 % DSP determinista). Haz clic para configurar motores IA (Local, Bridge o Nube).',
  zeroStagesBadge: 'IA: 0/{total} ETAPAS (DSP)',
  offlineBadge: 'IA: SIN CONEXIÓN (DSP)',
  zeroStagesCardBadge: '0/{total} ETAPAS · 100% DSP',
  offlineCardBadge: 'SIN CONEXIÓN · 100% DSP',
  zeroStagesSubtitle: 'Todas las etapas están configuradas en modo DSP determinista',
  offlineSubtitle: 'Sin conexión a motores externos y 0 etapas IA activas (100% DSP)',
  zeroStagesTooltip:
    'Estado IA: Las {total} etapas del pipeline están en modo DSP determinista (0/{total} etapas IA). Haz clic para activar etapas IA.',
  offlineTooltip:
    'Estado IA: Sin conexión a Bridge/Nube y 0/{total} etapas IA activas (100 % DSP determinista). Haz clic para configurar motores IA.',
  modeBridge: 'BRIDGE',
  modeCloud: 'NUBE',
  modeLocal: 'LOCAL',
  engineBridge: 'Companion Bridge Local (Python GPU/CPU :7860)',
  engineCloud: 'Cloud BYOK API (Clave privada en navegador)',
  engineWebGpu: 'Navegador Local (WebGPU / WASM)',
  engineWasm: 'Navegador Local (WASM SIMD)',
  engineDsp: 'Navegador Local (DSP Determinista)',
  activeBadge: 'IA: {mode} ({active}/{total})',
  activeTooltip:
    'Estado IA: {mode} — {engine}. Etapas activas: {active}/{total}. Ninguna acción IA hace fallback silencioso.',
};
