// ─────────────────────────────────────────────────────────
// Zone ribbon — marca de agua de forma de onda por banda de velocidad
// ─────────────────────────────────────────────────────────

export function buildWatermarkSvg(peaks: number[], isProcessed: boolean): string {
  if (!peaks || peaks.length === 0) return '';
  const n = peaks.length;
  const topPoints: string[] = [];
  const botPoints: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = ((i / Math.max(1, n - 1)) * 100).toFixed(1);
    const amp = Math.max(0.04, Math.min(0.95, peaks[i] ?? 0));
    const yTop = (20 - amp * 17).toFixed(1);
    const yBot = (20 + amp * 17).toFixed(1);
    topPoints.push(`${x},${yTop}`);
    botPoints.unshift(`${x},${yBot}`);
  }
  const polyPoints = [...topPoints, ...botPoints].join(' ');
  return `
    <svg class="zone-waveform-watermark ${isProcessed ? 'is-processed' : 'is-original'}" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1="20" x2="100" y2="20" class="watermark-centerline" />
      <polygon points="${polyPoints}" class="watermark-polygon" />
    </svg>
  `;
}
