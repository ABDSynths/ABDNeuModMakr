import { clamp } from '../../core/dsp/DspMath.ts';
import { getLoopViewWindow } from './drawCanvas.ts';
import type { LoopEditorHost } from './types.ts';

export function bindLoopCanvasEvents(host: LoopEditorHost, canvas: HTMLCanvasElement): void {
  const d = host.loopData;
  if (!d) return;

  const getMetrics = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const waveW = rect.width * 0.72;
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    const normX = clamp(relX / Math.max(1, waveW), 0, 1);
    return { rect, waveW, relX, relY, normX };
  };

  canvas.addEventListener('pointerdown', (e) => {
    const { waveW, relX } = getMetrics(e.clientX, e.clientY);
    if (relX > waveW) return;

    const { viewStart, viewEnd } = getLoopViewWindow(host);
    const viewSpan = Math.max(1, viewEnd - viewStart);
    const startX = ((d.loopStart - viewStart) / viewSpan) * waveW;
    const endX = ((d.loopEnd - viewStart) / viewSpan) * waveW;

    const hitDistStart = Math.abs(relX - startX);
    const hitDistEnd = Math.abs(relX - endX);
    if (hitDistStart < 16 && hitDistStart <= hitDistEnd) {
      host.draggingHandle = 'start';
      canvas.setPointerCapture(e.pointerId);
    } else if (hitDistEnd < 16) {
      host.draggingHandle = 'end';
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!host.draggingHandle) return;
    const { waveW, relX } = getMetrics(e.clientX, e.clientY);
    const { viewStart, viewEnd } = getLoopViewWindow(host);
    const viewSpan = Math.max(1, viewEnd - viewStart);
    const targetFrame = viewStart + (clamp(relX, 0, waveW) / waveW) * viewSpan;
    const minGap = Math.max(16, Math.round(d.sampleRate * 0.005));

    if (host.draggingHandle === 'start') {
      let f = clamp(Math.round(targetFrame), 0, Math.max(0, d.loopEnd - minGap));
      if (host.snapZeroCrossing) {
        f = clamp(
          host.context.loopTools.snapFrameToRisingZeroCrossing(d.monoPcm, f, 256),
          0,
          Math.max(0, d.loopEnd - minGap)
        );
      }
      d.loopStart = f;
    } else {
      let f = clamp(Math.round(targetFrame), d.loopStart + minGap, d.totalFrames);
      if (host.snapZeroCrossing) {
        f = clamp(
          host.context.loopTools.snapFrameToRisingZeroCrossing(d.monoPcm, f, 256),
          d.loopStart + minGap,
          d.totalFrames
        );
      }
      d.loopEnd = f;
    }

    host.syncInputs();
    host.notifyLiveUpdate();
    host.drawCanvas();
  });

  const finishDrag = (e: PointerEvent) => {
    if (host.draggingHandle) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture error
      }
      host.draggingHandle = null;
    }
  };
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  canvas.addEventListener('dblclick', (e) => {
    const { waveW, relX } = getMetrics(e.clientX, e.clientY);
    if (relX > waveW) return;
    const { viewStart, viewEnd } = getLoopViewWindow(host);
    const viewSpan = Math.max(1, viewEnd - viewStart);
    let targetFrame = Math.round(viewStart + (relX / waveW) * viewSpan);
    if (host.snapZeroCrossing) {
      targetFrame = host.context.loopTools.snapFrameToRisingZeroCrossing(d.monoPcm, targetFrame, 256);
    }

    if (Math.abs(targetFrame - d.loopStart) < Math.abs(targetFrame - d.loopEnd)) {
      d.loopStart = clamp(targetFrame, 0, d.loopEnd - 16);
    } else {
      d.loopEnd = clamp(targetFrame, d.loopStart + 16, d.totalFrames);
    }
    host.syncInputs();
    host.notifyLiveUpdate();
    host.drawCanvas();
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const { normX } = getMetrics(e.clientX, e.clientY);
      const { viewStart, viewEnd } = getLoopViewWindow(host);
      const focusFrame = viewStart + normX * (viewEnd - viewStart);
      host.viewCenterNorm = clamp(focusFrame / Math.max(1, d.totalFrames), 0, 1);
      const factor = e.deltaY < 0 ? 1.35 : 1 / 1.35;
      host.zoomFactor = clamp(host.zoomFactor * factor, 1, 32);
      host.drawCanvas();
      const lbl = host.backdropEl?.querySelector('#lbl-loop-zoom');
      if (lbl) lbl.textContent = `${host.zoomFactor.toFixed(1)}x`;
    },
    { passive: false }
  );

  canvas.addEventListener('keydown', (e: KeyboardEvent) => {
    const minGap = Math.max(16, Math.round(d.sampleRate * 0.005));
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const step = (e.shiftKey ? 100 : 1) * dir;
      if (e.altKey) {
        let f = clamp(d.loopEnd + step, d.loopStart + minGap, d.totalFrames);
        if (host.snapZeroCrossing && Math.abs(step) >= 10) {
          f = clamp(
            host.context.loopTools.snapFrameToRisingZeroCrossing(d.monoPcm, f, 256),
            d.loopStart + minGap,
            d.totalFrames
          );
        }
        d.loopEnd = f;
      } else {
        let f = clamp(d.loopStart + step, 0, Math.max(0, d.loopEnd - minGap));
        if (host.snapZeroCrossing && Math.abs(step) >= 10) {
          f = clamp(
            host.context.loopTools.snapFrameToRisingZeroCrossing(d.monoPcm, f, 256),
            0,
            Math.max(0, d.loopEnd - minGap)
          );
        }
        d.loopStart = f;
      }
      host.syncInputs();
      host.notifyLiveUpdate();
      host.drawCanvas();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      host.backdropEl?.querySelector<HTMLButtonElement>('#btn-loop-audition-play')?.click();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      host.backdropEl?.querySelector<HTMLButtonElement>('#btn-loop-zoom-in')?.click();
    } else if (e.key === '-') {
      e.preventDefault();
      host.backdropEl?.querySelector<HTMLButtonElement>('#btn-loop-zoom-out')?.click();
    }
  });
}
