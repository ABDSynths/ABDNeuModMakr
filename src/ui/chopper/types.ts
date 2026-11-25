// Fase 3: slicer contracts come straight from the shared SSOT.
import type { CoreLoopToolsBoundary, CoreMediaBoundary, CoreSlicerBoundary, CoreTakeDspBoundary } from '../../core/CoreService.ts';
import type { ExtendedRegion, UnifiedSurfaceUiConfig, WorkingMode, Zone } from '../../core/types.ts';
import type {
  DetectedSlice,
  ManualSilenceRange,
  SlicerOptions,
  SlicerResult,
} from '@abdsynths/shared/contracts/types/loopSlicer.ts';
import type { NoiseProfile } from '@abdsynths/shared/dsp/take/index.ts';
import type { FocusTrap } from '../modalFocusTrap.ts';

/** Contrato del modal publicado a la app: CoreService mas callbacks de sesion. */
export interface AudioChopperContext {
  media: CoreMediaBoundary;
  slicer: CoreSlicerBoundary;
  loopTools: CoreLoopToolsBoundary;
  takes: CoreTakeDspBoundary;
  getCurrentWorkingMode: () => WorkingMode;
  onInjectClassicZones?: (
    zones: Zone[],
    audioSamples: Array<{ name: string; buffer: ArrayBuffer }>
  ) => void;
  onInjectExtendedRegions?: (
    regions: ExtendedRegion[],
    audioSamples: Array<{ name: string; buffer: ArrayBuffer }>
  ) => void;
  onUpdateTempoSync?: (tempoSync: NonNullable<UnifiedSurfaceUiConfig['tempoSync']>) => void;
  onAuditionPcm?: (pcm: Float32Array, sampleRate: number) => void;
  onStopAudition?: () => void;
  onRegisterSampleBuffer?: (name: string, buffer: ArrayBuffer) => void;
}

export interface ContextMenuItem {
  label: string;
  icon?: string;
  isHeader?: boolean;
  isDivider?: boolean;
  isDanger?: boolean;
  onClick?: () => void;
}

export interface ChopperState {
  backdropEl: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  magnifierCanvas: HTMLCanvasElement | null;
  pcm: Float32Array;
  zoomFactor: number;
  viewCenterNorm: number;
  currentResult: SlicerResult | null;
  selectedSliceId: string | null;
  hoveredBoundaryIndex: number;
  draggedBoundaryIndex: number;
  activeBoundaryIndex: number;
  isDraggingMagnifier: boolean;
  context: AudioChopperContext;
  options: SlicerOptions;
  sourceFilename: string;
  sampleRate: number;
  playingSliceId: string | null;
  normalizeEnabled: boolean;
  manualCutFrames: Set<number>;
  isDraggingBoundary: boolean;
  magDragStartMouseX: number;
  magDragStartCutFrame: number;
  capturedNoiseProfile: NoiseProfile | null;
  activeContextMenuEl: HTMLElement | null;
  manualSilenceRanges: ManualSilenceRange[];
  manualCutsPolicy: 'prompt' | 'keep' | 'discard';
  sourcePcm: Float32Array | null;
  // Fase 42.5: trampa de foco y dialogo de confirmacion (movidos a sessionOps/fileOps).
  focusTrap: FocusTrap | null;
  nestedTrap: FocusTrap | null;
  activeConfirmModalEl: HTMLElement | null;
  _chopperKeyboardHandler?: (e: Event) => void;
}

export interface ChopperContext {
  state: ChopperState;
  isBoundaryManual: (frame: number) => boolean;
  getActiveCutFrame: () => number;
  close: () => void;
  checkZeroCrossing: (frame: number) => boolean;
  bindEvents: () => void;
  navigateBoundary: (delta: number) => void;
  bindTableEvents: () => void;
  auditionSlice: (slice: DetectedSlice, toggleStopIfSame?: boolean) => void;
  showContextMenu: (x: number, y: number, items: ContextMenuItem[]) => void;
  removeManualBoundary: (frame: number) => void;
  render: () => void;
  snapActiveBoundary0X: () => void;
  handleToggleSliceSilence: (sliceId: string) => void;
  registerManualBoundary: (newFrame: number, oldFrame?: number) => void;
  auditionConformedLoop: () => void;
  auditionFullWav: () => void;
  bindCanvasInteraction: () => void;
  bindMagnifierInteraction: () => void;
  drawMagnifierCanvas: () => void;
  drawWaveformCanvas: () => void;
  handleInjectConformedLoopIntoSession: () => void;
  handleInjectSlicesIntoSession: () => void;
  hasManualCuts: () => boolean;
  importSliceMarkersFile: (file: File) => Promise<void>;
  loadAudioFile: (file: File) => Promise<void>;
  loadTestDemoBeat: () => void;
  nudgeActiveBoundary: (deltaSamples: number) => void;
  recomputeSlices: (forceAuto: boolean) => void;
  reconcileSlicesAfterAudioClean: (actionLabel: string) => Promise<void>;
  refreshTable: () => void;
  runWhisperVocalAlignment: () => Promise<void>;
  showManualCutsConfirmationModal: (descriptionHtml: string, onKeep: () => void, onDiscard: () => void, onCancel: () => void) => void;
  showStemSeparationModal: () => void;
  syncActiveSliceFromBoundary: () => void;
  extractBoundaryFrames: (result: SlicerResult | null, length: number) => number[];
  deleteSlice: (result: SlicerResult, pcm: Float32Array, sampleRate: number, sliceId: string, options: SlicerOptions) => SlicerResult;
  stopAudition: () => void;
  updateMagnifierHeader: () => void;
  closeContextMenu: () => void;
  // Fase 42.5: modulos chopperSessionOps (los invoca chopperFileOps via ctx).
  suspendFocusTrap: () => void;
  resumeFocusTrap: () => void;
  closeConfirmModal: (resumeParent?: boolean) => void;
}
