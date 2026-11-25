import { clamp, linearToDb } from '../../core/dsp/DspMath.ts';
import { getLayerColors, resolveThemeToken } from './themeColors.ts';
import type { RealtimeSpectrumSnapshot, SpectralViewContext } from './types.ts';

export function drawPartialsMode(
  viewCtx: SpectralViewContext,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rt?: RealtimeSpectrumSnapshot
): void {
  const inspection = viewCtx.getInspection();
  if (!inspection) return;

  const { summary } = inspection;
  const activePartials = viewCtx.getActivePartials();
  const partialTracks = viewCtx.getActivePartialTracks();
  const keyboardMode = viewCtx.getKeyboardMode();
  const padBottom = 18;
  const padTop = 20;
  const plotH = Math.max(40, height - padBottom - padTop);
  const layerColors = getLayerColors();
  const mutedColor = resolveThemeToken('--color-text-muted');
  const accentColor = resolveThemeToken('--color-accent');
  const warningColor = resolveThemeToken('--color-warning');
  const infoColor = resolveThemeToken('--color-cable-midi-in');

  ctx.strokeStyle = resolveThemeToken('--color-panel-border');
  ctx.lineWidth = 1;
  for (let g = 1; g <= 3; g++) {
    const y = padTop + (plotH * g) / 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const layerByPartial = new Map<number, number>();
  for (const t of partialTracks) {
    layerByPartial.set(t.partialIndex, t.layerIndex);
  }

  const barSlotW = width / 64;
  const barW = Math.max(2, barSlotW * 0.66);

  for (let k = 0; k < 64; k++) {
    const amp = activePartials[k] ?? 0;
    const relDb = linearToDb(amp, -72, 1e-5);
    const normH = clamp((relDb + 60) / 60, 0.02, 1);
    const bh = normH * plotH;
    const x = k * barSlotW + (barSlotW - barW) * 0.5;
    const y = padTop + plotH - bh;

    const layerIdx = layerByPartial.get(k + 1) ?? 0;
    ctx.fillStyle = layerColors[layerIdx % layerColors.length];
    ctx.globalAlpha = amp > 1e-4 ? 0.9 : 0.22;
    ctx.fillRect(x, y, barW, bh);

    if (keyboardMode !== 'original') {
      const origAmp = summary.amplitudes[k] ?? 0;
      if (origAmp > 1e-4) {
        const origDb = linearToDb(origAmp, -72, 1e-5);
        const origNormH = clamp((origDb + 60) / 60, 0.02, 1);
        const origY = padTop + plotH - origNormH * plotH;
        ctx.fillStyle = infoColor;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x - 1, origY - 1, barW + 2, 2);
      }
    }

    if (k === 0 || (k + 1) % 8 === 0) {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = mutedColor;
      ctx.font = '9px monospace';
      ctx.fillText(`H${k + 1}`, x - 2, height - 4);
    }
  }
  ctx.globalAlpha = 1.0;

  ctx.font = 'bold 10px monospace';
  ctx.fillStyle =
    keyboardMode === 'original'
      ? infoColor
      : keyboardMode === 'enhanced'
        ? accentColor
        : warningColor;
  const modeTitle =
    keyboardMode === 'enhanced'
      ? 'C: ENHANCED DSP 64 PARTIALS (CYAN TICKS = A: ORIGINAL REFERENCE)'
      : keyboardMode === 'resynthesis'
        ? 'B: LEGACY SCAPE/SPHERE 64 PARTIALS (CYAN TICKS = A: ORIGINAL REFERENCE)'
        : 'A: ORIGINAL SAMPLE 64 HARMONIC PARTIALS';
  ctx.fillText(modeTitle, 8, 14);

  if (rt && rt.isPlaying && rt.bins.length > 0) {
    ctx.strokeStyle =
      rt.mode === 'enhanced'
        ? accentColor
        : rt.mode === 'resynthesis'
          ? warningColor
          : infoColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const n = Math.min(64, rt.bins.length);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * width;
      const norm = rt.bins[i] / 255.0;
      const y = padTop + plotH * (1.0 - norm);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
