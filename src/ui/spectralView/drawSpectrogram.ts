import {
  getLayerColors,
  lerpChannel,
  magnitudeToHeatColor,
  parseRgbToken,
  resolveThemeToken,
} from './themeColors.ts';
import type { SpectralViewContext } from './types.ts';

export function drawSpectrogramMode(
  viewCtx: SpectralViewContext,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const inspection = viewCtx.getInspection();
  if (!inspection) return;

  const spectrogram = viewCtx.getActiveSpectrogram() ?? inspection.spectrogram;
  const partialTracks = viewCtx.getActivePartialTracks();
  const cols = Math.max(1, spectrogram.frameCount);
  const rows = Math.max(1, spectrogram.binCount);
  const cellW = width / cols;
  const cellH = height / rows;
  const layerColors = getLayerColors();
  const bgRgb = parseRgbToken('--color-bg-base-rgb');
  const accentRgb = parseRgbToken('--color-accent-rgb');
  const midRgb: [number, number, number] = [
    lerpChannel(bgRgb[0], accentRgb[0], 0.45),
    lerpChannel(bgRgb[1], accentRgb[1], 0.45),
    lerpChannel(bgRgb[2], accentRgb[2], 0.45),
  ];
  const successRgb = parseRgbToken('--color-success-rgb');
  const warnRgb = parseRgbToken('--color-warning-rgb');

  // 1. STFT magnitude heatmap for active source
  for (let c = 0; c < cols; c++) {
    const colMags = spectrogram.magnitudes[c];
    if (!colMags) continue;
    const x = c * cellW;
    for (let r = 0; r < rows; r++) {
      const val = colMags[r] ?? 0;
      if (val <= 0.02) continue;
      const y = height - (r + 1) * cellH;
      ctx.fillStyle = magnitudeToHeatColor(val, bgRgb, midRgb, successRgb, warnRgb);
      ctx.fillRect(x, y, Math.ceil(cellW), Math.ceil(cellH));
    }
  }

  ctx.strokeStyle = resolveThemeToken('--color-panel-border');
  ctx.lineWidth = 1;
  for (let g = 1; g <= 4; g++) {
    const y = (height * g) / 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // 2. Partial Trajectories Overlay color-coded by layer
  if (viewCtx.getShowPartialsOverlay() && partialTracks.length > 0) {
    const maxFreq = Math.max(1, spectrogram.maxFreqHz);
    for (const track of partialTracks) {
      if (track.frames.length === 0) continue;
      ctx.strokeStyle = layerColors[track.layerIndex % layerColors.length];
      ctx.lineWidth = track.partialIndex === 1 ? 2.2 : 1.35;
      ctx.globalAlpha = Math.max(0.4, Math.min(0.95, 0.4 + track.meanAmplitude * 1.4));

      ctx.beginPath();
      for (let i = 0; i < track.frames.length; i++) {
        const pt = track.frames[i];
        const x = pt.timeNorm * width;
        const y = height - Math.min(1, pt.freqHz / maxFreq) * height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  // 3. Source mode badge
  const keyboardMode = viewCtx.getKeyboardMode();
  const badgeLabel =
    keyboardMode === 'enhanced'
      ? 'C: ENHANCED DSP RESYNTHESIS STFT + TRAJECTORIES'
      : keyboardMode === 'resynthesis'
        ? 'B: LEGACY SCAPE/SPHERE RESYNTHESIS STFT + TRAJECTORIES'
        : 'A: ORIGINAL SAMPLE STFT + DETECTED PARTIAL TRAJECTORIES';
  ctx.font = 'bold 10px monospace';
  ctx.fillStyle =
    keyboardMode === 'original'
      ? resolveThemeToken('--color-cable-midi-in')
      : keyboardMode === 'enhanced'
        ? resolveThemeToken('--color-accent')
        : resolveThemeToken('--color-warning');
  ctx.fillText(badgeLabel, 8, 14);
}
