// ─────────────────────────────────────────────────────────
// Zone ribbon — etiquetas numericas de detune, volumen y pan
// ─────────────────────────────────────────────────────────

function signed(value: number, suffix = ''): string {
  const v = Math.round(value);
  if (v < 0) return `-${-v}${suffix}`;
  if (v > 0) return `+${v}${suffix}`;
  return `0${suffix}`;
}

export function detuneToString(detune: number): string {
  return signed(detune);
}

export function volumeToString(volume: number): string {
  return signed(volume);
}

export function volumeToLongString(volume: number): string {
  return signed(volume, 'dB');
}

export function panToString(pan: number): string {
  return signed(pan);
}
