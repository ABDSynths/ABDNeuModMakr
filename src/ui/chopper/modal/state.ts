// ─────────────────────────────────────────────────────────
// AudioChopperModal — modal/state
// Todo el estado mutable del modal en un unico objeto `ChopperState`.
// ─────────────────────────────────────────────────────────

import type { AudioChopperContext, ChopperState } from '../types.ts';

export function createChopperState(context: AudioChopperContext): ChopperState {
  return {
    backdropEl: null,
    canvas: null,
    magnifierCanvas: null,
    pcm: new Float32Array(0),
    zoomFactor: 1,
    viewCenterNorm: 0.5,
    currentResult: null,
    selectedSliceId: null,
    hoveredBoundaryIndex: -1,
    draggedBoundaryIndex: -1,
    activeBoundaryIndex: 1,
    isDraggingMagnifier: false,
    context,
    options: { ...context.slicer.defaultOptions },
    sourceFilename: '',
    sampleRate: 44100,
    playingSliceId: null,
    normalizeEnabled: false,
    manualCutFrames: new Set(),
    isDraggingBoundary: false,
    magDragStartMouseX: 0,
    magDragStartCutFrame: 0,
    capturedNoiseProfile: null,
    activeContextMenuEl: null,
    manualSilenceRanges: [],
    manualCutsPolicy: 'prompt',
    sourcePcm: null,
    focusTrap: null,
    nestedTrap: null,
    activeConfirmModalEl: null,
  };
}
