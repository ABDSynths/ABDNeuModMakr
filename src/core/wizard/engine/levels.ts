// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: nivel compartido lineal -> dBFS
// ─────────────────────────────────────────────────────────

export function linearToDbfs(peak: number): number {
  return peak > 1e-9 ? Number((20 * Math.log10(peak)).toFixed(1)) : -Infinity;
}
