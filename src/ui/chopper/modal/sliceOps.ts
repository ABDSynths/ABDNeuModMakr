// ─────────────────────────────────────────────────────────
// AudioChopperModal — modal/sliceOps
// Cortes manuales, rangos de silencio y recalculo de slices.
// ─────────────────────────────────────────────────────────

import type { ChopperContext } from '../types.ts';

export function isBoundaryManual(ctx: ChopperContext, frame: number): boolean {
  if (ctx.state.manualCutFrames.has(frame)) return true;
  for (const mf of ctx.state.manualCutFrames) {
    if (Math.abs(mf - frame) <= 6) return true;
  }
  return false;
}

export function registerManualBoundary(ctx: ChopperContext, newFrame: number, oldFrame?: number): void {
  if (oldFrame !== undefined) {
    for (const mf of Array.from(ctx.state.manualCutFrames)) {
      if (Math.abs(mf - oldFrame) <= 6) {
        ctx.state.manualCutFrames.delete(mf);
      }
    }
  }
  ctx.state.manualCutFrames.add(newFrame);
}

export function removeManualBoundary(ctx: ChopperContext, frame: number): void {
  for (const mf of Array.from(ctx.state.manualCutFrames)) {
    if (Math.abs(mf - frame) <= 6) {
      ctx.state.manualCutFrames.delete(mf);
    }
  }
}

export function hasManualCuts(ctx: ChopperContext): boolean {
  return ctx.state.manualCutFrames.size > 0 || ctx.state.manualSilenceRanges.length > 0;
}

/** Recalcula el resultado respetando (o no) los cortes manuales vigentes. */
export function recomputeSlices(ctx: ChopperContext, forceAuto: boolean): void {
  const { pcm, sampleRate, options } = ctx.state;
  if (pcm.length === 0) {
    ctx.state.currentResult = null;
    return;
  }
  const result =
    forceAuto || !hasManualCuts(ctx)
      ? ctx.state.context.slicer.sliceAudioBuffer(pcm, sampleRate, options)
      : ctx.state.context.slicer.sliceAudioBufferPreservingManualCuts(
          pcm,
          sampleRate,
          options,
          Array.from(ctx.state.manualCutFrames),
          ctx.state.manualSilenceRanges
        );
  ctx.state.currentResult = result;
  if (!ctx.state.selectedSliceId && result.slices.length > 0) {
    const firstValid = result.slices.find((s) => !s.isSilence);
    ctx.state.selectedSliceId = firstValid ? firstValid.id : result.slices[0].id;
  }
  const boundaries = ctx.state.context.slicer.extractBoundaryFrames(result, pcm.length);
  if (ctx.state.activeBoundaryIndex >= boundaries.length - 1) {
    ctx.state.activeBoundaryIndex = Math.max(1, boundaries.length - 2);
  }
}

export function handleToggleSliceSilence(ctx: ChopperContext, sliceId: string): void {
  const result = ctx.state.currentResult;
  if (!result) return;
  const sl = result.slices.find((s) => s.id === sliceId);
  if (!sl) return;
  const willBeSilence = !sl.isSilence;
  ctx.state.currentResult = ctx.state.context.slicer.toggleSliceSilence(
    result,
    sliceId,
    ctx.state.sampleRate,
    ctx.state.options
  );

  if (willBeSilence) {
    ctx.state.manualSilenceRanges.push({ start: sl.startFrame, end: sl.endFrame });
  } else {
    ctx.state.manualSilenceRanges = ctx.state.manualSilenceRanges.filter(
      (r) => !(Math.abs(r.start - sl.startFrame) < 32 && Math.abs(r.end - sl.endFrame) < 32)
    );
  }

  ctx.drawWaveformCanvas();
  ctx.drawMagnifierCanvas();
  ctx.refreshTable();
}
