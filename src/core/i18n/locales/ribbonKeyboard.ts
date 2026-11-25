// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: cinta de zonas y franja de teclado
// Cabecera de la cinta 2D y controles de rango visible del teclado.
// ─────────────────────────────────────────────────────────

import type { LocaleDict } from '../types.ts';

export const ZONE_RIBBON_EN: LocaleDict = {
  headerTitle: 'KEY (0 C-2 .. 127 G8) × VELOCITY (1..127) ZONE MAP',
  headerHintClassic: 'Drag vertical border: Key Split | Drag horizontal line: Vel Split',
  headerHintExtended: '2D Multi-Region Map — Click region to select | Drag borders to resize Key & Velocity',
  waveLabel: 'WAVE:',
  waveOrig: 'A: Original',
  waveProc: 'B: Processed',
  waveOrigTitle: 'Show original input sample waveform on the ribbon',
  waveProcTitle: 'Show processed / resynthesized waveform on the ribbon',
};

export const KEYBOARD_STRIP_EN: LocaleDict = {
  rangeLabel: 'KEYBED RANGE:',
  octDownTitle: 'Shift visible keyboard range down 1 octave',
  octUpTitle: 'Shift visible keyboard range up 1 octave',
};

export const ZONE_RIBBON_ES: LocaleDict = {
  headerTitle: 'MAPA DE ZONAS: TECLA (0 C-2 .. 127 G8) × VELOCIDAD (1..127)',
  headerHintClassic: 'Arrastra borde vertical: División de Tecla | Arrastra línea horizontal: División de Velocidad',
  headerHintExtended: 'Mapa 2D Multi-Región — Clic para seleccionar | Arrastra bordes para ajustar Tecla y Velocidad',
  waveLabel: 'ONDA:',
  waveOrig: 'A: Original',
  waveProc: 'B: Procesada',
  waveOrigTitle: 'Mostrar forma de onda de la muestra original en la cinta',
  waveProcTitle: 'Mostrar forma de onda procesada / resintetizada en la cinta',
};

export const KEYBOARD_STRIP_ES: LocaleDict = {
  rangeLabel: 'RANGO DE TECLADO:',
  octDownTitle: 'Desplazar rango visible del teclado 1 octava hacia abajo',
  octUpTitle: 'Desplazar rango visible del teclado 1 octava hacia arriba',
};
