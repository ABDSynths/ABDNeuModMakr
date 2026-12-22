import { clamp } from '../../core/dsp/DspMath.ts';
import { closeContextMenu } from './eventsOps.ts';
import type { ChopperContext } from './types.ts';
import { drawMagnifierCanvas, drawWaveformCanvas } from './canvasOps.ts';
import { refreshTable, updateMagnifierHeader } from './renderOps.ts';
export function bindCanvasPointerEvents(ui: ChopperContext): void {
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

  const getXFromFrame = (frame: number): number => {
    const rect = canvas.getBoundingClientRect();
    const totalFrames = ui.state.pcm.length;
    const zoom = clamp(ui.state.zoomFactor, 1, 16);
    const windowFrames = Math.max(64, Math.round(totalFrames / zoom));
    const centerFrame = clamp(Math.round(ui.state.viewCenterNorm * totalFrames), 0, totalFrames);
    const viewStart = clamp(centerFrame - Math.floor(windowFrames * 0.5), 0, Math.max(0, totalFrames - windowFrames));
    const viewSpan = Math.max(1, windowFrames);
    return ((frame - viewStart) / viewSpan) * rect.width;
  };

  // Hover & Drag detection for overview boundary lines
  canvas.addEventListener('mousemove', (e: MouseEvent) => {
    if (ui.state.isDraggingBoundary) {
      if (!ui.state.currentResult) return;
      const targetFrame = getFrameFromMouseX(e.clientX);
      ui.state.currentResult = ui.state.context.slicer.moveSliceBoundary(
        ui.state.currentResult,
        ui.state.pcm,
        ui.state.sampleRate,
        ui.state.draggedBoundaryIndex,
        targetFrame,
        ui.state.options.snapZeroCrossing,
        ui.state.options
      );
      ui.state.activeBoundaryIndex = ui.state.draggedBoundaryIndex;
      drawWaveformCanvas(ui);
      drawMagnifierCanvas(ui);
      updateMagnifierHeader(ui);
      refreshTable(ui);
      return;
    }

    if (!ui.state.currentResult || ui.state.pcm.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);

    let foundIdx = -1;
    for (let bIdx = 1; bIdx < boundaries.length - 1; bIdx++) {
      const bx = getXFromFrame(boundaries[bIdx]);
      if (Math.abs(mouseX - bx) <= 7) {
        foundIdx = bIdx;
        break;
      }
    }

    if (foundIdx !== ui.state.hoveredBoundaryIndex) {
      ui.state.hoveredBoundaryIndex = foundIdx;
      canvas.style.cursor = foundIdx > 0 ? 'col-resize' : 'crosshair';
      drawWaveformCanvas(ui);
    }
  });

  canvas.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.button !== 0) return; // Only left button for boundary dragging/selecting
    closeContextMenu(ui);

    if (ui.state.hoveredBoundaryIndex > 0) {
      ui.state.isDraggingBoundary = true;
      ui.state.draggedBoundaryIndex = ui.state.hoveredBoundaryIndex;
      ui.state.activeBoundaryIndex = ui.state.hoveredBoundaryIndex;
      drawWaveformCanvas(ui);
      drawMagnifierCanvas(ui);
      updateMagnifierHeader(ui);
      return;
    }

    // Normal click: select slice and update active boundary
    const clickedFrame = getFrameFromMouseX(e.clientX);
    const hit = ui.state.currentResult?.slices.find(
      (s) => clickedFrame >= s.startFrame && clickedFrame <= s.endFrame
    );
    if (hit) {
      ui.state.selectedSliceId = hit.id;
      if (ui.state.currentResult) {
        const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);
        // If first slice, select boundary #1; otherwise select boundary at slice start
        const bIdx = boundaries.findIndex((b) => Math.abs(b - hit.startFrame) < 32);
        ui.state.activeBoundaryIndex = bIdx > 0 && bIdx < boundaries.length - 1 ? bIdx : 1;
      }
      ui.auditionSlice(hit);
      drawWaveformCanvas(ui);
      drawMagnifierCanvas(ui);
      updateMagnifierHeader(ui);
      refreshTable(ui);
    }
  });

  window.addEventListener('mouseup', () => {
    if (ui.state.isDraggingBoundary) {
      ui.state.isDraggingBoundary = false;
      ui.state.draggedBoundaryIndex = -1;
      drawWaveformCanvas(ui);
      drawMagnifierCanvas(ui);
      updateMagnifierHeader(ui);
      refreshTable(ui);
    }
  });

}
