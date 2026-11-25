import { linearToDb } from '../../core/dsp/DspMath.ts';
import type {
  AuditionTargetMode,
  SpectralDisplayMode,
  SpectralViewContext,
} from './types.ts';

function bindPlayButton(
  ctx: SpectralViewContext,
  selector: string,
  targetMode: AuditionTargetMode,
  zoneId: string
): void {
  ctx.container.querySelector(selector)?.addEventListener('click', () => {
    if (ctx.getKeyboardMode() !== targetMode) {
      ctx.setKeyboardMode(targetMode);
      ctx.handlers.onKeyboardModeChange(targetMode);
      ctx.renderShell();
    }
    ctx.handlers.onAuditionZone(zoneId, targetMode);
    ctx.drawCanvas();
    ctx.ensureRealtimeLoop();
  });
}

export function bindSpectralEvents(ctx: SpectralViewContext): void {
  const inspection = ctx.getInspection();
  if (!inspection) return;
  const zoneId = inspection.zoneId;

  ctx.container.querySelectorAll('.btn-spec-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode') as SpectralDisplayMode | null;
      if (mode && mode !== ctx.getDisplayMode()) {
        ctx.setDisplayMode(mode);
        ctx.renderShell();
        ctx.drawCanvas();
      }
    });
  });

  ctx.container.querySelector('#btn-toggle-overlay')?.addEventListener('click', () => {
    ctx.toggleShowPartialsOverlay();
    ctx.renderShell();
    ctx.drawCanvas();
  });

  bindPlayButton(ctx, '#btn-play-orig', 'original', zoneId);
  bindPlayButton(ctx, '#btn-play-resynth', 'resynthesis', zoneId);
  bindPlayButton(ctx, '#btn-play-enhanced', 'enhanced', zoneId);
  bindPlayButton(ctx, '#btn-play-resv2', 'resynator_v2', zoneId);

  ctx.container.querySelector('#btn-stop-audition')?.addEventListener('click', () => {
    ctx.handlers.onStopAudition();
    ctx.drawCanvas();
  });

  ctx.container.querySelectorAll('.btn-keyb-mode').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kbMode = btn.getAttribute('data-keyb') as AuditionTargetMode | null;
      if (kbMode && kbMode !== ctx.getKeyboardMode()) {
        ctx.setKeyboardMode(kbMode);
        ctx.handlers.onKeyboardModeChange(kbMode);
        ctx.renderShell();
        ctx.drawCanvas();
      }
    });
  });

  const canvas = ctx.getCanvas();
  if (canvas) {
    canvas.addEventListener('mousemove', (e) => handleSpectralCanvasHover(ctx, e));
    canvas.addEventListener('mouseleave', () => {
      const hoverInfo = ctx.getHoverInfoEl();
      if (hoverInfo) {
        hoverInfo.textContent = 'Hover graph to inspect frequency, partial & layer';
      }
    });
  }

  const wrap = ctx.container.querySelector('#spectral-canvas-wrap');
  if (wrap && typeof ResizeObserver !== 'undefined') {
    ctx.getResizeObserver()?.disconnect();
    const ro = new ResizeObserver(() => {
      ctx.drawCanvas();
    });
    ro.observe(wrap);
    ctx.setResizeObserver(ro);
  }
}

export function handleSpectralCanvasHover(ctx: SpectralViewContext, e: MouseEvent): void {
  const canvas = ctx.getCanvas();
  const inspection = ctx.getInspection();
  const hoverInfo = ctx.getHoverInfoEl();
  if (!canvas || !inspection || !hoverInfo) return;

  const rect = canvas.getBoundingClientRect();
  const xNorm = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
  const yNorm = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
  const displayMode = ctx.getDisplayMode();
  const keyboardMode = ctx.getKeyboardMode();

  if (displayMode === 'spectrogram') {
    const spec = ctx.getActiveSpectrogram() ?? inspection.spectrogram;
    const timeSec = xNorm * inspection.durationSec;
    const freqHz = (1 - yNorm) * spec.maxFreqHz;
    const harmIdx = Math.max(1, Math.round(freqHz / Math.max(1, inspection.summary.detectedF0Hz)));
    const srcTag =
      keyboardMode === 'enhanced'
        ? 'C: Enhanced'
        : keyboardMode === 'resynthesis'
          ? 'B: Legacy'
          : 'A: Original';
    hoverInfo.textContent = `[${srcTag}] t = ${timeSec.toFixed(2)}s | freq = ${freqHz.toFixed(0)} Hz (~H${harmIdx})`;
    return;
  }

  if (displayMode === 'partials') {
    const pIdx = Math.min(63, Math.max(0, Math.floor(xNorm * 64)));
    const activeAmps = ctx.getActivePartials();
    const amp = activeAmps[pIdx] ?? 0;
    const origAmp = inspection.summary.amplitudes[pIdx] ?? 0;
    const offHz = inspection.summary.frequencyOffsets[pIdx] ?? 0;
    const freqHz = (pIdx + 1) * inspection.summary.detectedF0Hz + offHz;
    const track = ctx.getActivePartialTracks().find((t) => t.partialIndex === pIdx + 1);
    const layerNum = (track?.layerIndex ?? 0) + 1;
    const ampDb = amp > 1e-5 ? `${linearToDb(amp).toFixed(1)} dB` : '-inf dB';
    const origDb = origAmp > 1e-5 ? `${linearToDb(origAmp).toFixed(1)} dB` : '-inf dB';
    hoverInfo.textContent = `Partial H${pIdx + 1}: ${freqHz.toFixed(1)} Hz | Active: ${ampDb} (Orig: ${origDb}) | Layer L${layerNum}`;
    return;
  }

  const timeSec = xNorm * inspection.durationSec;
  const col = Math.min(
    inspection.waveformPeaks.max.length - 1,
    Math.floor(xNorm * inspection.waveformPeaks.max.length)
  );
  const peakAt = (p: { min: number[]; max: number[] }) =>
    Math.max(Math.abs(p.min[col] ?? 0), Math.abs(p.max[col] ?? 0));
  const origPeak = peakAt(inspection.waveformPeaks);
  const resPeak = peakAt(inspection.resynthPeaks);
  const enhPeak = peakAt(inspection.enhancedResynthPeaks ?? inspection.resynthPeaks);
  hoverInfo.textContent = `t = ${timeSec.toFixed(2)}s | A Orig: ${origPeak.toFixed(3)} | B Legacy: ${resPeak.toFixed(3)} | C Enhanced: ${enhPeak.toFixed(3)}`;
}
