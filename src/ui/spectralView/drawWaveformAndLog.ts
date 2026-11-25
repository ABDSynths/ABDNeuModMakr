import { SpectrumPlotter } from '@abdsynths/shared/components';
import { clamp, linearToDb } from '../../core/dsp/DspMath.ts';
import { resolveThemeToken } from './themeColors.ts';
import type { RealtimeSpectrumSnapshot, SpectralViewContext } from './types.ts';

export function drawSharedLogCurveMode(viewCtx: SpectralViewContext): void {
  const sharedPlotterWrap = viewCtx.getSharedPlotterWrap();
  const inspection = viewCtx.getInspection();
  if (!sharedPlotterWrap || !inspection) return;

  const wrap = sharedPlotterWrap.parentElement;
  const width = Math.max(320, wrap?.clientWidth || 640);
  const height = Math.max(110, wrap?.clientHeight || 140);

  viewCtx.getSharedPlotter()?.destroy();
  sharedPlotterWrap.innerHTML = '';

  const plotter = new SpectrumPlotter(sharedPlotterWrap, {
    width,
    height,
    minDb: -60,
    maxDb: 0,
    gridColor: resolveThemeToken('--color-panel-border'),
    textColor: resolveThemeToken('--color-text-muted'),
  });
  viewCtx.setSharedPlotter(plotter);

  const numPoints = 64;
  const targetCurve: number[] = [];
  const modelCurve: number[] = [];
  const residualCurve: number[] = [];

  const { spectrogram, summary } = inspection;
  const modelPartials =
    viewCtx.getKeyboardMode() === 'enhanced'
      ? (inspection.enhancedPartials ?? summary.amplitudes)
      : (inspection.legacyPartials ?? summary.amplitudes);
  const f0 = Math.max(20, summary.detectedF0Hz);
  const logMin = Math.log10(20);
  const logMax = Math.log10(20000);

  for (let i = 0; i < numPoints; i++) {
    const freqHz = Math.pow(10, logMin + (i / (numPoints - 1)) * (logMax - logMin));
    const binPos = Math.min(
      spectrogram.binCount - 1,
      Math.max(0, Math.round((freqHz / Math.max(1, spectrogram.maxFreqHz)) * (spectrogram.binCount - 1)))
    );
    let meanNorm = 0;
    for (let c = 0; c < spectrogram.frameCount; c++) {
      meanNorm += spectrogram.magnitudes[c]?.[binPos] ?? 0;
    }
    meanNorm /= Math.max(1, spectrogram.frameCount);
    const targetDb = -60 + meanNorm * 58;

    const harmIdx = clamp(Math.round(freqHz / f0) - 1, 0, 63);
    const pAmp = modelPartials[harmIdx] ?? 0;
    const modelDb = pAmp > 1e-4 ? Math.max(-60, linearToDb(pAmp)) : -58;
    const resDb = clamp(-48 + Math.abs(targetDb - modelDb) * 0.6, -60, 0);

    targetCurve.push(Number(targetDb.toFixed(1)));
    modelCurve.push(Number(modelDb.toFixed(1)));
    residualCurve.push(Number(resDb.toFixed(1)));
  }

  plotter.render({ target: targetCurve, model: modelCurve, residual: residualCurve });
}

export function drawWaveformAbMode(
  viewCtx: SpectralViewContext,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rt?: RealtimeSpectrumSnapshot
): void {
  const inspection = viewCtx.getInspection();
  if (!inspection) return;

  const { waveformPeaks, resynthPeaks } = inspection;
  const enhancedPeaks = inspection.enhancedResynthPeaks ?? resynthPeaks;
  const laneH = height / 3;
  const origColor = resolveThemeToken('--color-cable-midi-in');
  const legacyColor = resolveThemeToken('--color-warning');
  const enhancedColor = resolveThemeToken('--color-accent');
  const borderColor = resolveThemeToken('--color-panel-border-strong');
  const dimGridColor = resolveThemeToken('--color-panel-border');

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  for (let div = 1; div <= 2; div++) {
    const yDiv = laneH * div;
    ctx.beginPath();
    ctx.moveTo(0, yDiv);
    ctx.lineTo(width, yDiv);
    ctx.stroke();
  }

  const drawEnvelope = (
    peaks: { min: number[]; max: number[] },
    centerY: number,
    ampSpan: number,
    color: string,
    isHighlighted: boolean
  ) => {
    const cols = peaks.max.length;
    if (cols === 0) return;
    const colW = width / cols;
    ctx.strokeStyle = dimGridColor;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.globalAlpha = isHighlighted ? 0.96 : 0.68;
    for (let c = 0; c < cols; c++) {
      const minV = Math.max(-1, Math.min(1, peaks.min[c] ?? 0));
      const maxV = Math.max(-1, Math.min(1, peaks.max[c] ?? 0));
      const yTop = centerY - maxV * ampSpan;
      const yBot = centerY - minV * ampSpan;
      ctx.fillRect(c * colW, yTop, Math.max(1, colW - 0.5), Math.max(1.5, yBot - yTop));
    }
    ctx.globalAlpha = 1.0;
  };

  const activeMode = rt?.isPlaying && rt.mode ? rt.mode : viewCtx.getKeyboardMode();
  drawEnvelope(waveformPeaks, laneH * 0.54, laneH * 0.40, origColor, activeMode === 'original');
  drawEnvelope(resynthPeaks, laneH * 1.54, laneH * 0.40, legacyColor, activeMode === 'resynthesis');
  drawEnvelope(enhancedPeaks, laneH * 2.54, laneH * 0.40, enhancedColor, activeMode === 'enhanced');

  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = origColor;
  ctx.fillText(
    `A: ORIGINAL SAMPLE (${waveformPeaks.rmsDb} dB RMS)${activeMode === 'original' ? ' [ACTIVE]' : ''}`,
    8,
    13
  );
  ctx.fillStyle = legacyColor;
  ctx.fillText(
    `B: LEGACY SCAPE/SPHERE RESYNTHESIS (${resynthPeaks.rmsDb} dB RMS)${activeMode === 'resynthesis' ? ' [ACTIVE]' : ''}`,
    8,
    laneH + 13
  );
  ctx.fillStyle = enhancedColor;
  ctx.fillText(
    `C: ENHANCED DSP RESYNTHESIS (${enhancedPeaks.rmsDb} dB RMS)${activeMode === 'enhanced' ? ' [ACTIVE]' : ''}`,
    8,
    laneH * 2 + 13
  );
}
