import { clamp } from '../../core/dsp/DspMath.ts';
import type { LoopEditorHost } from './types.ts';

export function resolveLoopThemeToken(varName: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return val || fallback;
}

export function getLoopViewWindow(host: LoopEditorHost): { viewStart: number; viewEnd: number } {
  const d = host.loopData;
  if (!d) return { viewStart: 0, viewEnd: 0 };
  const zoom = clamp(host.zoomFactor, 1, 32);
  const span = Math.max(64, Math.round(d.totalFrames / zoom));
  const half = Math.floor(span * 0.5);
  const center = Math.round(clamp(host.viewCenterNorm, 0, 1) * d.totalFrames);
  const viewStart = clamp(center - half, 0, Math.max(0, d.totalFrames - span));
  const viewEnd = clamp(viewStart + span, viewStart + 1, d.totalFrames);
  return { viewStart, viewEnd };
}

export function drawLoopEditorCanvas(host: LoopEditorHost): void {
  if (!host.canvas || !host.loopData) return;
  const d = host.loopData;
  const canvas = host.canvas;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = rect.height;
  ctx.clearRect(0, 0, width, height);

  const waveW = Math.floor(width * 0.72);
  const seamX0 = waveW + 1;
  const seamW = Math.max(80, width - seamX0);

  const accentColor = resolveLoopThemeToken('--color-accent', 'currentColor');
  const warningColor = resolveLoopThemeToken('--color-warning', 'currentColor');
  const successColor = resolveLoopThemeToken('--color-success', accentColor);
  const dangerColor = resolveLoopThemeToken('--color-danger', warningColor);
  const dimGridColor = resolveLoopThemeToken('--color-panel-border-dim', 'currentColor');
  const borderColor = resolveLoopThemeToken('--color-panel-border', 'currentColor');
  const textColor = resolveLoopThemeToken('--color-text-muted', 'currentColor');
  const elevatedBg = resolveLoopThemeToken('--color-panel-surface-elevated', 'transparent');

  const { viewStart, viewEnd } = getLoopViewWindow(host);
  const viewSpan = Math.max(1, viewEnd - viewStart);
  const env = host.context.loopTools.computeZoomedWaveformEnvelope(
    d.monoPcm,
    viewStart,
    viewEnd,
    Math.min(480, Math.max(120, Math.floor(waveW / 2)))
  );

  const centerY = height * 0.5;
  const ampSpan = height * 0.38;

  ctx.strokeStyle = dimGridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(waveW, centerY);
  ctx.stroke();

  const loopStartX = clamp(((d.loopStart - viewStart) / viewSpan) * waveW, 0, waveW);
  const loopEndX = clamp(((d.loopEnd - viewStart) / viewSpan) * waveW, 0, waveW);
  if (loopEndX > loopStartX) {
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(loopStartX, 0, loopEndX - loopStartX, height);
    ctx.globalAlpha = 1.0;

    const xfadeFrames = Math.round((d.loopCrossfadeMs / 1000) * d.sampleRate);
    if (xfadeFrames > 0) {
      const xfadeStartX = clamp(((d.loopEnd - xfadeFrames - viewStart) / viewSpan) * waveW, loopStartX, loopEndX);
      if (loopEndX > xfadeStartX + 1) {
        ctx.fillStyle = warningColor;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(xfadeStartX, 0, loopEndX - xfadeStartX, height);
        ctx.globalAlpha = 1.0;
      }
    }
  }

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  const colCount = env.max.length;
  for (let i = 0; i < colCount; i++) {
    const x = (i / Math.max(1, colCount - 1)) * waveW;
    const topY = centerY - (env.max[i] ?? 0) * ampSpan;
    const botY = centerY - (env.min[i] ?? 0) * ampSpan;
    ctx.fillRect(x, topY, Math.max(1, waveW / colCount), Math.max(1, botY - topY));
  }

  ctx.strokeStyle = successColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(loopStartX, 0);
  ctx.lineTo(loopStartX, height);
  ctx.stroke();
  ctx.fillStyle = successColor;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('L-START', Math.min(waveW - 48, loopStartX + 4), 14);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(loopEndX, 0);
  ctx.lineTo(loopEndX, height);
  ctx.stroke();
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('L-END', Math.max(4, loopEndX - 40), 14);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(seamX0, 0);
  ctx.lineTo(seamX0, height);
  ctx.stroke();

  const seam = host.context.loopTools.computeLoopSeamAnalysis(d.monoPcm, d.loopStart, d.loopEnd, 64);
  const w = seam.windowFrames;
  const seamAmp = height * 0.35;

  ctx.fillStyle = elevatedBg;
  ctx.fillRect(seamX0, 0, seamW, height);
  ctx.strokeStyle = dimGridColor;
  ctx.beginPath();
  ctx.moveTo(seamX0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();

  const seamMidX = seamX0 + seamW * 0.5;
  ctx.strokeStyle = warningColor;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.moveTo(seamMidX, 0);
  ctx.lineTo(seamMidX, height);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < w; i++) {
    const x = seamX0 + (i / w) * (seamMidX - seamX0);
    const y = centerY - seam.preEndSamples[i] * seamAmp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = successColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < w; i++) {
    const x = seamMidX + (i / w) * (width - seamMidX);
    const y = centerY - seam.postStartSamples[i] * seamAmp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '10px monospace';
  ctx.fillText('SEAM MAGNIFIER', seamX0 + 8, 14);
  ctx.fillStyle = seam.seamQualityPercent >= 85 ? successColor : seam.seamQualityPercent >= 60 ? warningColor : dangerColor;
  ctx.font = 'bold 11px monospace';
  ctx.fillText(`${seam.seamQualityPercent.toFixed(0)}% MATCH`, width - 75, 14);

  const scoreBadge = host.backdropEl?.querySelector('#badge-seam-score');
  if (scoreBadge) {
    scoreBadge.innerHTML = `Seam Match: <strong>${seam.seamQualityPercent.toFixed(0)}%</strong>`;
  }
}
