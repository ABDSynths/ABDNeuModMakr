import { escHtml } from '../escape.ts';
import type { ContextMenuItem } from './types.ts';
import { toast } from '../notify.ts';
import { clamp } from '../../core/dsp/DspMath.ts';
import type { ChopperContext } from './types.ts';
import { drawMagnifierCanvas, drawWaveformCanvas } from './canvasOps.ts';
import { refreshTable, updateMagnifierHeader } from './renderOps.ts';

import { bindCanvasPointerEvents } from './chopperCanvasPointerEvents.ts';
import { bindCanvasContextMenuEvents } from './chopperCanvasContextMenuEvents.ts';
import { bindCanvasDoubleClickEvents } from './chopperCanvasDoubleClickEvents.ts';
export function bindCanvasInteraction(ui: ChopperContext): void {
  bindCanvasPointerEvents(ui);
  bindCanvasContextMenuEvents(ui);
  bindCanvasDoubleClickEvents(ui);
}


export function bindMagnifierInteraction(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;
  const magCanvas = ui.state.backdropEl.querySelector('#chopper-magnifier-canvas') as HTMLCanvasElement | null;
  if (!magCanvas) return;

  magCanvas.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.button !== 0) return;
    closeContextMenu(ui);
    if (!ui.state.currentResult || ui.state.pcm.length === 0) return;

    ui.state.isDraggingMagnifier = true;
    ui.state.magDragStartMouseX = e.clientX;
    ui.state.magDragStartCutFrame = ui.getActiveCutFrame();
    drawMagnifierCanvas(ui);
  });

  window.addEventListener('mousemove', (e: MouseEvent) => {
    if (!ui.state.isDraggingMagnifier || !ui.state.currentResult || ui.state.pcm.length === 0) return;
    if (!ui.state.magnifierCanvas) return;

    const rect = ui.state.magnifierCanvas.getBoundingClientRect();
    const deltaX = e.clientX - ui.state.magDragStartMouseX;
    const totalMagnifierWindowSamples = 512;
    const samplesPerPixel = totalMagnifierWindowSamples / Math.max(1, rect.width);
    const deltaSamples = Math.round(deltaX * samplesPerPixel);
    const targetFrame = ui.state.magDragStartCutFrame + deltaSamples;

    const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);
    if (boundaries.length <= 2) return;
    const bIdx = clamp(ui.state.activeBoundaryIndex, 1, boundaries.length - 2);

    ui.registerManualBoundary(targetFrame, ui.state.magDragStartCutFrame);

    ui.state.currentResult = ui.state.context.slicer.moveSliceBoundary(
      ui.state.currentResult,
      ui.state.pcm,
      ui.state.sampleRate,
      bIdx,
      targetFrame,
      false, // Real-time exact sample dragging (no snap during drag)
      ui.state.options
    );

    drawWaveformCanvas(ui);
    drawMagnifierCanvas(ui);
    updateMagnifierHeader(ui);
    refreshTable(ui);
  });

  window.addEventListener('mouseup', () => {
    if (ui.state.isDraggingMagnifier) {
      ui.state.isDraggingMagnifier = false;
      drawWaveformCanvas(ui);
      drawMagnifierCanvas(ui);
      updateMagnifierHeader(ui);
      refreshTable(ui);
    }
  });
}

export function bindTableEvents(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;

  ui.state.backdropEl.querySelectorAll<HTMLTableRowElement>('.nmm-data-table tbody tr').forEach((tr) => {
    tr.addEventListener('click', () => {
      const sliceId = tr.dataset.sliceId;
      const sl = ui.state.currentResult?.slices.find((s) => s.id === sliceId);
      if (sl && ui.state.currentResult) {
        ui.state.selectedSliceId = sl.id;
        const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);
        const bIdx = boundaries.findIndex((b) => Math.abs(b - sl.startFrame) < 32);
        ui.state.activeBoundaryIndex = bIdx > 0 && bIdx < boundaries.length - 1 ? bIdx : 1;
        ui.auditionSlice(sl);
        drawWaveformCanvas(ui);
        drawMagnifierCanvas(ui);
        updateMagnifierHeader(ui);
        refreshTable(ui);
      }
    });
  });

  ui.state.backdropEl.querySelectorAll<HTMLButtonElement>('.btn-play-slice').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sliceId = btn.dataset.sliceId;
      const sl = ui.state.currentResult?.slices.find((s) => s.id === sliceId);
      if (sl) ui.auditionSlice(sl);
    });
  });

  ui.state.backdropEl.querySelectorAll<HTMLButtonElement>('.btn-toggle-silence-row').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sliceId = btn.dataset.sliceId;
      if (sliceId && ui.state.currentResult) {
        ui.handleToggleSliceSilence(sliceId);
      }
    });
  });

  ui.state.backdropEl.querySelectorAll<HTMLButtonElement>('.btn-delete-slice').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sliceId = btn.dataset.sliceId;
      if (sliceId && ui.state.currentResult) {
        const sl = ui.state.currentResult.slices.find((s) => s.id === sliceId);
        if (sl) ui.removeManualBoundary(sl.startFrame);
        ui.state.currentResult = ui.state.context.slicer.deleteSlice(ui.state.currentResult, ui.state.pcm, ui.state.sampleRate, sliceId, ui.state.options);
        const boundaries = ui.state.context.slicer.extractBoundaryFrames(ui.state.currentResult, ui.state.pcm.length);
        if (ui.state.activeBoundaryIndex >= boundaries.length - 1) {
          ui.state.activeBoundaryIndex = Math.max(1, boundaries.length - 2);
        }
        ui.render();
        toast('Removed slice marker.', 'info');
      }
    });
  });
}

export function showContextMenu(ui: ChopperContext, x: number, y: number, items: ContextMenuItem[]): void {
  closeContextMenu(ui);

  const menu = document.createElement('div');
  menu.className = 'chopper-context-menu';
  menu.style.left = `${Math.min(window.innerWidth - 210, Math.max(10, x))}px`;
  menu.style.top = `${Math.min(window.innerHeight - 250, Math.max(10, y))}px`;

  items.forEach((it) => {
    if (it.isHeader) {
      const header = document.createElement('div');
      header.className = 'chopper-menu-header';
      header.textContent = it.label;
      menu.appendChild(header);
    } else if (it.isDivider) {
      const div = document.createElement('div');
      div.className = 'chopper-menu-divider';
      menu.appendChild(div);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chopper-menu-item ${it.isDanger ? 'danger-item' : ''}`;
      btn.innerHTML = `${it.icon || ''} <span>${escHtml(it.label)}</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeContextMenu(ui);
        it.onClick?.();
      });
      menu.appendChild(btn);
    }
  });

  document.body.appendChild(menu);
  ui.state.activeContextMenuEl = menu;

  const onOutsideClick = (e: MouseEvent) => {
    if (!menu.contains(e.target as Node)) {
      closeContextMenu(ui);
      window.removeEventListener('click', onOutsideClick);
    }
  };
  setTimeout(() => {
    window.addEventListener('click', onOutsideClick);
  }, 10);
}

export function closeContextMenu(ui: ChopperContext): void {
  if (ui.state.activeContextMenuEl) {
    ui.state.activeContextMenuEl.remove();
    ui.state.activeContextMenuEl = null;
  }
}
