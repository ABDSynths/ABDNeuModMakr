// ─────────────────────────────────────────────────────────
// AudioChopperModal — modal/context
// Une el estado del modal con las operaciones de cada dominio.
// ─────────────────────────────────────────────────────────

import { auditionConformedLoop, auditionFullWav, auditionSlice } from '../auditionOps.ts';
import { drawMagnifierCanvas, drawWaveformCanvas } from '../canvasOps.ts';
import { importSliceMarkersFile, loadAudioFile, loadTestDemoBeat } from '../chopperFileOps.ts';
import { bindCanvasInteraction, bindMagnifierInteraction, bindTableEvents, closeContextMenu, showContextMenu } from '../eventsOps.ts';
import { refreshTable, render, updateMagnifierHeader } from '../renderOps.ts';
import type { ChopperContext, ChopperState } from '../types.ts';
import { closeConfirmModal, resumeFocusTrap, showManualCutsConfirmationModal, suspendFocusTrap } from '../session/confirmModal.ts';
import { handleInjectConformedLoopIntoSession } from '../session/injectLoop.ts';
import { handleInjectSlicesIntoSession } from '../session/injectSlices.ts';
import { reconcileSlicesAfterAudioClean } from '../session/reconcile.ts';
import { showStemSeparationModal } from '../session/stemModal.ts';
import { runWhisperVocalAlignment } from '../session/whisperAlign.ts';
import { getActiveCutFrame, checkZeroCrossing, navigateBoundary, nudgeActiveBoundary, snapActiveBoundary0X, stopAudition, syncActiveSliceFromBoundary } from './boundaryOps.ts';
import { bindChopperEvents, closeChopper } from './lifecycle.ts';
import { handleToggleSliceSilence, hasManualCuts, isBoundaryManual, recomputeSlices, registerManualBoundary, removeManualBoundary } from './sliceOps.ts';

export function createChopperContext(state: ChopperState): ChopperContext {
  const ctx: ChopperContext = {
    state,
    isBoundaryManual: (frame) => isBoundaryManual(ctx, frame),
    getActiveCutFrame: () => getActiveCutFrame(ctx),
    close: () => closeChopper(ctx),
    checkZeroCrossing: (frame) => checkZeroCrossing(ctx, frame),
    bindEvents: () => bindChopperEvents(ctx),
    navigateBoundary: (delta) => navigateBoundary(ctx, delta),
    bindTableEvents: () => bindTableEvents(ctx),
    auditionSlice: (slice, toggleStopIfSame) => auditionSlice(ctx, slice, toggleStopIfSame),
    showContextMenu: (x, y, items) => showContextMenu(ctx, x, y, items),
    removeManualBoundary: (frame) => removeManualBoundary(ctx, frame),
    render: () => render(ctx),
    snapActiveBoundary0X: () => snapActiveBoundary0X(ctx),
    handleToggleSliceSilence: (sliceId) => handleToggleSliceSilence(ctx, sliceId),
    registerManualBoundary: (newFrame, oldFrame) => registerManualBoundary(ctx, newFrame, oldFrame),
    auditionConformedLoop: () => auditionConformedLoop(ctx),
    auditionFullWav: () => auditionFullWav(ctx),
    bindCanvasInteraction: () => bindCanvasInteraction(ctx),
    bindMagnifierInteraction: () => bindMagnifierInteraction(ctx),
    drawMagnifierCanvas: () => drawMagnifierCanvas(ctx),
    drawWaveformCanvas: () => drawWaveformCanvas(ctx),
    handleInjectConformedLoopIntoSession: () => handleInjectConformedLoopIntoSession(ctx),
    handleInjectSlicesIntoSession: () => handleInjectSlicesIntoSession(ctx),
    hasManualCuts: () => hasManualCuts(ctx),
    importSliceMarkersFile: (file) => importSliceMarkersFile(ctx, file),
    loadAudioFile: (file) => loadAudioFile(ctx, file),
    loadTestDemoBeat: () => loadTestDemoBeat(ctx),
    nudgeActiveBoundary: (deltaSamples) => nudgeActiveBoundary(ctx, deltaSamples),
    recomputeSlices: (forceAuto) => recomputeSlices(ctx, forceAuto),
    reconcileSlicesAfterAudioClean: (actionLabel) => reconcileSlicesAfterAudioClean(ctx, actionLabel),
    refreshTable: () => refreshTable(ctx),
    runWhisperVocalAlignment: () => runWhisperVocalAlignment(ctx),
    showManualCutsConfirmationModal: (descriptionHtml, onKeep, onDiscard, onCancel) =>
      showManualCutsConfirmationModal(ctx, descriptionHtml, onKeep, onDiscard, onCancel),
    showStemSeparationModal: () => showStemSeparationModal(ctx),
    syncActiveSliceFromBoundary: () => syncActiveSliceFromBoundary(ctx),
    extractBoundaryFrames: (result, length) => (result ? state.context.slicer.extractBoundaryFrames(result, length) : []),
    deleteSlice: (result, pcm, sampleRate, sliceId, options) =>
      state.context.slicer.deleteSlice(result, pcm, sampleRate, sliceId, options),
    stopAudition: () => stopAudition(ctx),
    updateMagnifierHeader: () => updateMagnifierHeader(ctx),
    closeContextMenu: () => closeContextMenu(ctx),
    suspendFocusTrap: () => suspendFocusTrap(ctx),
    resumeFocusTrap: () => resumeFocusTrap(ctx),
    closeConfirmModal: (resumeParent) => closeConfirmModal(ctx, resumeParent),
  };
  return ctx;
}
