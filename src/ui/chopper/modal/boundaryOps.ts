// ─────────────────────────────────────────────────────────
// AudioChopperModal — modal/boundaryOps
// Frontera activa: lectura, navegacion, nudge, snap y audicion.
// ─────────────────────────────────────────────────────────

import { clamp } from '../../../core/dsp/DspMath.ts';
import type { ChopperContext } from '../types.ts';
import { toast } from '../../notify.ts';

export function getActiveCutFrame(ctx: ChopperContext): number {
  const { currentResult, pcm } = ctx.state;
  if (!currentResult || pcm.length === 0) return 0;
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(currentResult, pcm.length);
  if (boundaries.length <= 2) return Math.floor(pcm.length / 2);
  const idx = clamp(ctx.state.activeBoundaryIndex, 1, boundaries.length - 2);
  return boundaries[idx] ?? 0;
}

export function checkZeroCrossing(ctx: ChopperContext, frame: number): boolean {
  const { pcm } = ctx.state;
  if (pcm.length === 0 || frame < 0 || frame >= pcm.length) return false;
  const prev = frame > 0 ? pcm[frame - 1] : 0;
  const curr = pcm[frame];
  const next = frame < pcm.length - 1 ? pcm[frame + 1] : 0;
  return (
    (prev <= 0 && curr >= 0 && (prev < 0 || curr > 0)) ||
    (prev >= 0 && curr <= 0 && (prev > 0 || curr < 0)) ||
    (curr <= 0 && next >= 0 && (curr < 0 || next > 0)) ||
    (curr >= 0 && next <= 0 && (curr > 0 || next < 0)) ||
    Math.abs(curr) < 0.005
  );
}

export function navigateBoundary(ctx: ChopperContext, delta: number): void {
  const { currentResult, pcm } = ctx.state;
  if (!currentResult || pcm.length === 0) return;
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(currentResult, pcm.length);
  if (boundaries.length <= 2) return;

  const maxIdx = boundaries.length - 2;
  ctx.state.activeBoundaryIndex = clamp(ctx.state.activeBoundaryIndex + delta, 1, maxIdx);

  // Select the slice starting at this boundary
  const cutFrame = boundaries[ctx.state.activeBoundaryIndex];
  const hit = currentResult.slices.find((s) => Math.abs(s.startFrame - cutFrame) < 32);
  if (hit) {
    ctx.state.selectedSliceId = hit.id;
  }

  ctx.drawWaveformCanvas();
  ctx.drawMagnifierCanvas();
  ctx.updateMagnifierHeader();
  ctx.refreshTable();
}

export function syncActiveSliceFromBoundary(ctx: ChopperContext): void {
  const { currentResult, pcm } = ctx.state;
  if (!currentResult || pcm.length === 0) return;
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(currentResult, pcm.length);
  if (boundaries.length <= 2) return;
  const bIdx = clamp(ctx.state.activeBoundaryIndex, 1, boundaries.length - 2);
  const cutFrame = boundaries[bIdx];
  const hit = currentResult.slices.find((s) => Math.abs(s.startFrame - cutFrame) < 32);
  if (hit) {
    ctx.state.selectedSliceId = hit.id;
  }
  ctx.drawWaveformCanvas();
  ctx.drawMagnifierCanvas();
  ctx.updateMagnifierHeader();
  ctx.refreshTable();
}

export function stopAudition(ctx: ChopperContext): void {
  ctx.state.context.onStopAudition?.();
  if (ctx.state.playingSliceId) {
    ctx.state.playingSliceId = null;
    ctx.drawWaveformCanvas();
    ctx.drawMagnifierCanvas();
    ctx.updateMagnifierHeader();
    ctx.refreshTable();
  }
}

export function nudgeActiveBoundary(ctx: ChopperContext, deltaSamples: number): void {
  const { currentResult, pcm } = ctx.state;
  if (!currentResult || pcm.length === 0) return;
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(currentResult, pcm.length);
  if (boundaries.length <= 2) return;

  const bIdx = clamp(ctx.state.activeBoundaryIndex, 1, boundaries.length - 2);
  const currentF = boundaries[bIdx];
  const newF = currentF + deltaSamples;

  ctx.registerManualBoundary(newF, currentF);

  ctx.state.currentResult = ctx.state.context.slicer.moveSliceBoundary(
    currentResult,
    pcm,
    ctx.state.sampleRate,
    bIdx,
    newF,
    false,
    ctx.state.options
  );

  ctx.drawWaveformCanvas();
  ctx.drawMagnifierCanvas();
  ctx.refreshTable();
  ctx.updateMagnifierHeader();
}

export function snapActiveBoundary0X(ctx: ChopperContext): void {
  const { currentResult, pcm } = ctx.state;
  if (!currentResult || pcm.length === 0) return;
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(currentResult, pcm.length);
  if (boundaries.length <= 2) return;

  const bIdx = clamp(ctx.state.activeBoundaryIndex, 1, boundaries.length - 2);
  const currentF = boundaries[bIdx];
  const snapped = ctx.state.context.loopTools.snapFrameToNearestZeroCrossing(pcm, currentF, 256);

  ctx.registerManualBoundary(snapped, currentF);

  ctx.state.currentResult = ctx.state.context.slicer.moveSliceBoundary(
    currentResult,
    pcm,
    ctx.state.sampleRate,
    bIdx,
    snapped,
    false,
    ctx.state.options
  );

  ctx.drawWaveformCanvas();
  ctx.drawMagnifierCanvas();
  ctx.refreshTable();
  ctx.updateMagnifierHeader();
  const delta = snapped - currentF;
  toast(`Boundary #${bIdx} snapped to zero-crossing (${delta >= 0 ? '+' : ''}${delta} smp).`, 'info');
}
