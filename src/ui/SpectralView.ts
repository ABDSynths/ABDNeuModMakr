// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 4: Spectral & Resynthesis Monitor (`SpectralView.ts`)
// Shell modularizado en `./spectralView/*` (P2.3 Oleada 2A)
// ─────────────────────────────────────────────────────────

import type { SpectrumPlotter } from '@abdsynths/shared/components';
import { onAppLocaleChange } from '../core/i18n.ts';
import type { ZoneSpectralInspection } from '../core/types.ts';
import { bindSpectralEvents } from './spectralView/eventsAndHover.ts';
import {
  getActivePartialTracksForMode,
  getActivePartialsForMode,
  getActiveSpectrogramForMode,
  renderSpectralCanvas,
} from './spectralView/canvasRenderer.ts';
import { renderSpectralEmptyHtml, renderSpectralShellHtml } from './spectralView/templateHtml.ts';
import type {
  AuditionTargetMode,
  RealtimeSpectrumSnapshot,
  SpectralDisplayMode,
  SpectralViewContext,
  SpectralViewHandlers,
} from './spectralView/types.ts';

export type {
  AuditionTargetMode,
  SpectralDisplayMode,
  SpectralViewHandlers,
} from './spectralView/types.ts';

export class SpectralView {
  private readonly container: HTMLElement;
  private readonly handlers: SpectralViewHandlers;

  private inspection: ZoneSpectralInspection | null = null;
  private displayMode: SpectralDisplayMode = 'spectrogram';
  private showPartialsOverlay = true;
  private keyboardMode: AuditionTargetMode = 'original';

  private canvas: HTMLCanvasElement | null = null;
  private sharedPlotterWrap: HTMLElement | null = null;
  private sharedPlotter: SpectrumPlotter | null = null;
  private hoverInfoEl: HTMLElement | null = null;
  private meterFillEl: HTMLElement | null = null;
  private meterValEl: HTMLElement | null = null;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, handlers: SpectralViewHandlers) {
    this.container = container;
    this.handlers = handlers;
    onAppLocaleChange(() => {
      this.renderShell();
      this.drawCanvas();
    });
  }

  public setInspection(inspection: ZoneSpectralInspection | null): void {
    this.inspection = inspection;
    this.renderShell();
    this.drawCanvas();
    this.ensureRealtimeLoop();
  }

  public openLoopEditor(): void {
    this.handlers.onOpenLoopEditorModal?.();
  }

  public refreshTheme(): void {
    this.drawCanvas();
  }

  public getKeyboardMode(): AuditionTargetMode {
    return this.keyboardMode;
  }

  public notifyPlaybackStarted(): void {
    this.ensureRealtimeLoop();
  }

  public dispose(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sharedPlotter?.destroy();
    this.sharedPlotter = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private viewCtx(): SpectralViewContext {
    return {
      container: this.container,
      handlers: this.handlers,
      getInspection: () => this.inspection,
      getDisplayMode: () => this.displayMode,
      setDisplayMode: (mode) => {
        this.displayMode = mode;
      },
      getShowPartialsOverlay: () => this.showPartialsOverlay,
      toggleShowPartialsOverlay: () => {
        this.showPartialsOverlay = !this.showPartialsOverlay;
      },
      getKeyboardMode: () => this.keyboardMode,
      setKeyboardMode: (mode) => {
        this.keyboardMode = mode;
      },
      getCanvas: () => this.canvas,
      getSharedPlotterWrap: () => this.sharedPlotterWrap,
      getSharedPlotter: () => this.sharedPlotter,
      setSharedPlotter: (plotter) => {
        this.sharedPlotter = plotter;
      },
      getHoverInfoEl: () => this.hoverInfoEl,
      getResizeObserver: () => this.resizeObserver,
      setResizeObserver: (observer) => {
        this.resizeObserver = observer;
      },
      renderShell: () => this.renderShell(),
      drawCanvas: (rt) => this.drawCanvas(rt),
      ensureRealtimeLoop: () => this.ensureRealtimeLoop(),
      getActivePartials: () => getActivePartialsForMode(this.inspection, this.keyboardMode),
      getActivePartialTracks: () => getActivePartialTracksForMode(this.inspection, this.keyboardMode),
      getActiveSpectrogram: () => getActiveSpectrogramForMode(this.inspection, this.keyboardMode),
    };
  }

  private renderShell(): void {
    this.sharedPlotter?.destroy();
    this.sharedPlotter = null;
    if (!this.inspection) {
      this.container.innerHTML = renderSpectralEmptyHtml();
      return;
    }
    this.container.innerHTML = renderSpectralShellHtml(
      this.inspection,
      this.displayMode,
      this.showPartialsOverlay,
      this.keyboardMode
    );
    this.canvas = this.container.querySelector('#spectral-canvas');
    this.sharedPlotterWrap = this.container.querySelector('#shared-spectrum-plotter');
    this.hoverInfoEl = this.container.querySelector('#spectral-hover-readout');
    this.meterFillEl = this.container.querySelector('#spectral-meter-fill');
    this.meterValEl = this.container.querySelector('#spectral-meter-val');
    bindSpectralEvents(this.viewCtx());
  }

  private ensureRealtimeLoop(): void {
    if (typeof requestAnimationFrame === 'undefined' || this.rafId !== null) return;
    const tick = () => {
      const rt = this.handlers.getRealtimeSpectrum();
      this.updateMeter(rt.rmsDb, rt.isPlaying);
      if (rt.isPlaying) {
        this.drawCanvas(rt);
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this.drawCanvas();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateMeter(rmsDb: number, isPlaying: boolean): void {
    if (!this.meterFillEl || !this.meterValEl) return;
    if (!isPlaying || rmsDb <= -90) {
      this.meterFillEl.style.width = '0%';
      this.meterValEl.textContent = '-96.0 dB';
      return;
    }
    const pct = Math.max(0, Math.min(100, ((rmsDb + 60) / 60) * 100));
    this.meterFillEl.style.width = `${pct.toFixed(1)}%`;
    this.meterValEl.textContent = `${rmsDb.toFixed(1)} dB`;
  }

  private drawCanvas(rt?: RealtimeSpectrumSnapshot): void {
    renderSpectralCanvas(this.viewCtx(), rt);
  }
}
