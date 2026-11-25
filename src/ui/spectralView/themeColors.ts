export const LAYER_TOKEN_VARS: readonly string[] = [
  '--color-accent',
  '--color-warning',
  '--color-cable-midi-in',
  '--color-cable-midi-out',
];

/**
 * Resolves a CSS custom property from the active theme on `document.documentElement`,
 * following the `BaseRenderer.resolveColor` contract from `ABDShared/Code/Scope`.
 */
export function resolveThemeToken(varName: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return '';
  }
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

export function parseRgbToken(varName: string): [number, number, number] {
  const parts = resolveThemeToken(varName).split(',').map((s) => Number(s.trim()));
  if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
    return [parts[0], parts[1], parts[2]];
  }
  return [0, 0, 0];
}

export function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

export function getLayerColors(): string[] {
  return LAYER_TOKEN_VARS.map((cssVar) => resolveThemeToken(cssVar));
}

export function magnitudeToHeatColor(
  norm: number,
  bgRgb: [number, number, number],
  midRgb: [number, number, number],
  successRgb: [number, number, number],
  warnRgb: [number, number, number]
): string {
  const v = Math.max(0, Math.min(1, norm));
  let from = bgRgb;
  let to = midRgb;
  let t = v / 0.35;
  if (v >= 0.72) {
    from = successRgb;
    to = warnRgb;
    t = (v - 0.72) / 0.28;
  } else if (v >= 0.35) {
    from = midRgb;
    to = successRgb;
    t = (v - 0.35) / 0.37;
  }
  const r = lerpChannel(from[0], to[0], t);
  const g = lerpChannel(from[1], to[1], t);
  const b = lerpChannel(from[2], to[2], t);
  return `rgb(${r},${g},${b})`;
}
