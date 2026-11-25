import type { CoreLoopToolsBoundary, CoreMediaBoundary } from '../../core/CoreService.ts';
import type { AutoLoopAlgorithm, LoopMode, ZoneLoopEditorData } from '../../core/types.ts';

export interface LoopEditorModalContext {
  media: CoreMediaBoundary;
  loopTools: CoreLoopToolsBoundary;
  getLoopEditorData: (zoneId?: string, regionId?: string) => ZoneLoopEditorData | null;
  onUpdateLoopParams: (changes: {
    zoneId?: string;
    regionId?: string;
    loopMode?: LoopMode;
    loopStart?: number;
    loopEnd?: number;
    loopCrossfadeMs?: number;
  }) => Promise<void> | void;
  onAuditionLoop?: (opts: {
    zoneId?: string;
    regionId?: string;
    loopStartFrame?: number;
    loopEndFrame?: number;
    loopEnabled?: boolean;
  }) => void;
  onStopAudition?: () => void;
  onUpdateLiveLoopPoints?: (
    startFrame: number,
    endFrame: number,
    sampleRate: number,
    loopEnabled: boolean
  ) => void;
  onRegisterSampleBuffer?: (name: string, buffer: ArrayBuffer) => void;
  isAuditionPlaying?: () => boolean;
}

export interface LoopEditorHost {
  readonly context: LoopEditorModalContext;
  backdropEl: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  currentZoneId?: string;
  currentRegionId?: string;
  loopData: ZoneLoopEditorData | null;
  zoomFactor: number;
  viewCenterNorm: number;
  snapZeroCrossing: boolean;
  selectedAlgo: AutoLoopAlgorithm;
  draggingHandle: 'start' | 'end' | null;
  close(): void;
  render(): void;
  drawCanvas(): void;
  syncInputs(): void;
  notifyLiveUpdate(): void;
  loadAudioFile(file: File): Promise<void>;
  loadDemoSustainedLoop(): void;
}
