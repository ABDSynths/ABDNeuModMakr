// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: helpers de nombres y modo de trabajo
// ─────────────────────────────────────────────────────────

import type { WorkingMode } from '../../types.ts';

export function sanitizeClassicModelName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .trim();
  const base = cleaned.length > 0 ? cleaned : 'Init Model';
  return base.slice(0, 11);
}

export function describeWorkingModeForMusician(mode: WorkingMode): string {
  return mode === 'extended'
    ? 'Extended (Multicapa HD / Regiones 2D sin límite de 11 caracteres)'
    : 'Classic (Hardware 1:1 · 2 capas de velocidad por zona · nombre máx. 11 caracteres)';
}
