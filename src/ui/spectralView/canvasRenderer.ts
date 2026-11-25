// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SpectralView Active Band Selection & Canvas Dispatch
// ─────────────────────────────────────────────────────────

import type { ZoneSpectralInspection } from '../../core/types.ts';
import { drawPartialsMode } from './drawPartials.ts';
import { drawSpectrogramMode } from './drawSpectrogram.ts';
import { drawSharedLogCurveMode, drawWaveformAbMode } from './drawWaveformAndLog.ts';
import { resolveThemeToken } from './themeColors.ts';
import type {
  AuditionTargetMode,
  RealtimeSpectrumSnapshot,
  SpectralViewContext,
} from './types.ts';

export function getActivePartialsForMode(
  inspection: ZoneSpectralInspection | null,
  keyboardMode: AuditionTargetMode
): number[] {
  if (!inspection) return [];
  if (keyboardMode === 'enhanced' && inspection.enhancedPartials) {
    return inspection.enhancedPartials;
  }
  if (keyboardMode === 'resynthesis' && inspection.legacyPartials) {
    return inspection.legacyPartials;
  }
  return inspection.summary.amplitudes;
}

export function getActivePartialTracksForMode(
  inspection: ZoneSpectralInspection | null,
  keyboardMode: AuditionTargetMode
): ZoneSpectralInspection['partialTracks'] {
  if (!inspection) return [];
  if (keyboardMode === 'enhanced' && inspection.enhancedPartialTracks) {
    return inspection.enhancedPartialTracks;
  }
  if (keyboardMode === 'resynthesis' && inspection.legacyPartialTracks) {
    return inspection.legacyPartialTracks;
  }
  return inspection.partialTracks;
}

export function getActiveSpectrogramForMode(
  inspection: ZoneSpectralInspection | null,
  keyboardMode: AuditionTargetMode
): ZoneSpectralInspection['spectrogram'] | null {
  if (!inspection) return null;
  if (keyboardMode === 'enhanced' && inspection.enhancedSpectrogram) {
    return inspection.enhancedSpectrogram;
  }
  if (keyboardMode === 'resynthesis' && inspection.legacySpectrogram) {
    return inspection.legacySpectrogram;
  }
  return inspection.spectrogram;
}

export function renderSpectralCanvas(
  vCtx: SpectralViewContext,
  rt?: RealtimeSpectrumSnapshot
): void {
  const inspection = vCtx.getInspection();
  if (!inspection) return;
  const displayMode = vCtx.getDisplayMode();
  if (displayMode === 'log-curve') {
    drawSharedLogCurveMode(vCtx);
    return;
  }
  const canvas = vCtx.getCanvas();
  if (!canvas) return;
  const wrap = canvas.parentElement;
  if (!wrap) return;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const width = Math.max(300, wrap.clientWidth);
  const height = Math.max(110, wrap.clientHeight);
  if (
    canvas.width !== Math.round(width * dpr) ||
    canvas.height !== Math.round(height * dpr)
  ) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.scale(dpr, dpr);
  const bgColor =
    displayMode === 'spectrogram'
      ? resolveThemeToken('--color-lcd-bg')
      : resolveThemeToken('--color-panel-surface');
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);
  }
  if (displayMode === 'spectrogram') {
    drawSpectrogramMode(vCtx, ctx, width, height);
  } else if (displayMode === 'partials') {
    drawPartialsMode(vCtx, ctx, width, height, rt);
  } else {
    drawWaveformAbMode(vCtx, ctx, width, height, rt);
  }
  ctx.restore();
}
