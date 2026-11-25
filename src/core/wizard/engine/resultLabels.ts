// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: explicaciones transparentes y etiquetas
// ─────────────────────────────────────────────────────────

import { midiToNoteName } from '../../../ui/ZoneRibbon.ts';
import type {
  WizardAutoDecisionMetrics,
  WizardResolvedRole,
  WizardSliceRoleChoice,
} from './types.ts';

export interface WizardRoleLabelInput {
  resolvedRole: WizardResolvedRole;
  sliceCount: number;
  detectedCategory: string;
  suggestedParameterSet: number;
  hasRootOverride: boolean;
  effectiveRootKey: number;
  detectedF0Hz: number;
}

export function buildAutoDecisionReasonEs(
  roleChoice: WizardSliceRoleChoice,
  resolvedRole: WizardResolvedRole,
  metrics: WizardAutoDecisionMetrics
): string {
  if (roleChoice !== 'auto') {
    return `Selección manual del músico (${resolvedRole}). Diagnóstico medido: ${metrics.activeEventCount} evento(s), densidad ${metrics.transientDensityHz} ataques/s, sostén ${metrics.sustainRatioPct} %, F0 ${metrics.detectedF0Hz} Hz (${midiToNoteName(metrics.detectedMidiNote)}).`;
  }
  if (resolvedRole === 'drums') {
    return `Por qué elegí esto: ${metrics.activeEventCount} ataques percusivos (${metrics.transientDensityHz} ataques/s, cresta ${metrics.crestFactorDb} dB) y sostén corto (${metrics.sustainRatioPct} %).`;
  }
  if (resolvedRole === 'single') {
    const eventText =
      metrics.activeEventCount === 1
        ? '1 evento musical principal'
        : `cola de la misma nota (${metrics.distinctPitchCount} altura tonal)`;
    return `Por qué elegí esto: ${eventText}, sostén del ${metrics.sustainRatioPct} %, densidad baja (${metrics.transientDensityHz} ataques/s) y F0 en ${metrics.detectedF0Hz} Hz (${midiToNoteName(metrics.detectedMidiNote)}).`;
  }
  return `Por qué elegí esto: ${metrics.activeEventCount} notas/eventos detectados (${metrics.distinctPitchCount} alturas distintas, ${metrics.transientDensityHz} ataques/s) con F0 inicial en ${metrics.detectedF0Hz} Hz (${midiToNoteName(metrics.detectedMidiNote)}).`;
}

export function buildRoleLabel(input: WizardRoleLabelInput): {
  label: string;
  explanation: string;
} {
  if (input.resolvedRole === 'drums') {
    return {
      label: 'Batería / Percusión (Kit por golpes)',
      explanation: `Detectados ${input.sliceCount} golpes percusivos con ajuste al cruce por cero (zc-snap) y Parameter Set #8 (Drums & Perc).`,
    };
  }

  if (input.resolvedRole === 'melody') {
    return {
      label: 'Melodía / Frase (Varias notas)',
      explanation: `Cortadas ${input.sliceCount} notas con ajuste al cruce por cero (zc-snap) y repartidas en el teclado 0..127 (${input.detectedCategory}, Set #${input.suggestedParameterSet}).`,
    };
  }

  const rootText = input.hasRootOverride
    ? `ajustada a ${midiToNoteName(input.effectiveRootKey)} (MIDI ${input.effectiveRootKey}, auto F0: ${input.detectedF0Hz.toFixed(1)} Hz)`
    : `detectada en ${midiToNoteName(input.effectiveRootKey)} (${input.detectedF0Hz.toFixed(1)} Hz)`;
  return {
    label: 'Nota única / Instrumento cromático',
    explanation: `Nota raíz ${rootText} y extendida en todo el teclado 0..127 con 2 capas de velocidad (${input.detectedCategory}, Set #${input.suggestedParameterSet}).`,
  };
}
