import type { SpectrumPlotter } from '@abdsynths/shared/components';
import type { ZoneSpectralInspection } from '../../core/types.ts';

export type SpectralDisplayMode =
  | 'spectrogram'
  | 'partials'
  | 'waveform-ab'
  | 'log-curve';

export type AuditionTargetMode = 'original' | 'resynthesis' | 'enhanced' | 'resynator_v2';

export interface RealtimeSpectrumSnapshot {
  bins: Uint8Array;
  rmsDb: number;
  isPlaying: boolean;
  mode: AuditionTargetMode | null;
}

export interface SpectralViewHandlers {
  onAuditionZone: (zoneId: string, mode: AuditionTargetMode) => void;
  onStopAudition: () => void;
  onKeyboardModeChange: (mode: AuditionTargetMode) => void;
  getRealtimeSpectrum: () => RealtimeSpectrumSnapshot;
  onOpenLoopEditorModal?: () => void;
}

export interface SpectralViewContext {
  readonly container: HTMLElement;
  readonly handlers: SpectralViewHandlers;
  getInspection(): ZoneSpectralInspection | null;
  getDisplayMode(): SpectralDisplayMode;
  setDisplayMode(mode: SpectralDisplayMode): void;
  getShowPartialsOverlay(): boolean;
  toggleShowPartialsOverlay(): void;
  getKeyboardMode(): AuditionTargetMode;
  setKeyboardMode(mode: AuditionTargetMode): void;
  getCanvas(): HTMLCanvasElement | null;
  getSharedPlotterWrap(): HTMLElement | null;
  getSharedPlotter(): SpectrumPlotter | null;
  setSharedPlotter(plotter: SpectrumPlotter | null): void;
  getHoverInfoEl(): HTMLElement | null;
  getResizeObserver(): ResizeObserver | null;
  setResizeObserver(observer: ResizeObserver | null): void;
  renderShell(): void;
  drawCanvas(rt?: RealtimeSpectrumSnapshot): void;
  ensureRealtimeLoop(): void;
  getActivePartials(): number[];
  getActivePartialTracks(): ZoneSpectralInspection['partialTracks'];
  getActiveSpectrogram(): ZoneSpectralInspection['spectrogram'] | null;
}
