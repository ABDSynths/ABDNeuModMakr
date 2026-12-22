import { toast } from '../notify.ts';
import { clamp } from '../../core/dsp/DspMath.ts';
import type { ChopperContext } from './types.ts';
export function bindCanvasDoubleClickEvents(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;
  const canvas = ui.state.backdropEl.querySelector('#chopper-waveform-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  const getFrameFromMouseX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    const clickXNorm = clamp((clientX - rect.left) / rect.width, 0, 1);
    const totalFrames = ui.state.pcm.length;
    const zoom = clamp(ui.state.zoomFactor, 1, 16);
    const windowFrames = Math.max(64, Math.round(totalFrames / zoom));
    const centerFrame = clamp(Math.round(ui.state.viewCenterNorm * totalFrames), 0, totalFrames);
    const viewStart = clamp(centerFrame - Math.floor(windowFrames * 0.5), 0, Math.max(0, totalFrames - windowFrames));
    return Math.round(viewStart + clickXNorm * windowFrames);
  };


  // Hover & Drag detection for overview boundary lines
  canvas.addEventListener('dblclick', (e: MouseEvent) => {
    if (!ui.state.currentResult || ui.state.pcm.length === 0) return;
    const splitFrame = getFrameFromMouseX(e.clientX);
    ui.registerManualBoundary(splitFrame);
    ui.state.currentResult = ui.state.context.slicer.splitSliceAtFrame(
      ui.state.currentResult,
      ui.state.pcm,
      ui.state.sampleRate,
      splitFrame,
      ui.state.options.snapZeroCrossing,
      ui.state.options
    );

    const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);
    const newBIdx = boundaries.findIndex((b) => Math.abs(b - splitFrame) < 64);
    if (newBIdx > 0 && newBIdx < boundaries.length - 1) {
      ui.state.activeBoundaryIndex = newBIdx;
    }

    toast(`Added slice cut at ${splitFrame.toLocaleString()} smp.`, 'success');
    ui.render();
  });

}
