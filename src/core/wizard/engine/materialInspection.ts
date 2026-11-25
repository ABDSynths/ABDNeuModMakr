// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: Paso 1 (inspección de material)
// ─────────────────────────────────────────────────────────

import type { WizardMaterialInspection } from './types.ts';

const RAW_AUDIO_EXT_RE =
  /\.(wav|aif|aiff|aifc|flac|mp3|ogg|oga|m4a|aac|opus|webm|caf|ncw)$/i;
const SLICE_LOOP_EXT_RE = /\.(rx2|rex|rcy|cue)$/i;

/**
 * Distingue si el material elegido en el Paso 1 es:
 * - Un archivo de audio continuo / grabación (`raw_audio`) -> pasa por Paso 2 (Limpiar) y Paso 3 (Cortar y mapear).
 * - Un banco ya mapeado (`.sf2`, `.sfz`, `.dspreset`, `.model`, `.nmmodel`, etc.) (`mapped_bank`) ->
 *   ya tiene zonas y notas raíz, por lo que puede saltar directamente al Paso 4 tras revisar el preflight.
 */
export function inspectWizardMaterialFilename(
  filename: string,
  fileCount = 1,
  isRecordedTake = false
): WizardMaterialInspection {
  if (isRecordedTake) {
    return {
      kind: 'raw_audio',
      canFastTrackToStep4: false,
      recommendedNextStep: 'clean',
      reasonEs: 'Grabación de audio en vivo: pasará por Limpiar (Paso 2) y Cortar y mapear (Paso 3).',
    };
  }

  const trimmed = filename.trim();
  if (fileCount === 1 && (RAW_AUDIO_EXT_RE.test(trimmed) || SLICE_LOOP_EXT_RE.test(trimmed))) {
    return {
      kind: 'raw_audio',
      canFastTrackToStep4: false,
      recommendedNextStep: 'clean',
      reasonEs: 'Muestra o grabación de audio individual: pasará por Limpiar (Paso 2) y Cortar y mapear (Paso 3).',
    };
  }

  return {
    kind: 'mapped_bank',
    canFastTrackToStep4: true,
    recommendedNextStep: 'generate_export',
    reasonEs:
      'Instrumento o banco multipista ya mapeado: sus zonas y notas raíz están definidas; puedes ir directo al Paso 4 (Generar y exportar).',
  };
}
