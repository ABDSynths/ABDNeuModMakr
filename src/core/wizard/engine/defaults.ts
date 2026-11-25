// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard canonical defaults (Fase 35.5)
// ─────────────────────────────────────────────────────────

import type { MusicianWizardDefaults } from './types.ts';

/**
 * Defaults de músico obligatorios en Fase 35.5:
 * - trim con zero-cross activado (`trimSilence: true`, `snapZeroCrossing: true`)
 * - 2 capas en classic (`classicTwoVelocityLayers: true`)
 * - consentimiento siempre (`requireAiFallbackConsent: true`)
 * - "¿batería o melodía?" con "detectar solo" por defecto (`defaultRoleChoice: 'auto'`)
 */
export const MUSICIAN_WIZARD_DEFAULTS: Readonly<MusicianWizardDefaults> = {
  trimSilence: true,
  snapZeroCrossing: true,
  dcBlock: true,
  applyNoisePrintDsp: true,
  normalizePeak: true,
  normalizeTargetDbfs: -1.0,
  classicTwoVelocityLayers: true,
  classicVelSplit: 64,
  autoExtendKeybed: true,
  requireAiFallbackConsent: true,
  defaultRoleChoice: 'auto',
};
