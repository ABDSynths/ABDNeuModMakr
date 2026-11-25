// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Waveform AutoLoop Editor & Seam Magnifier Modal
// Shell modularizado en `./loopEditor/*` (P2.3 Oleada 2A)
// ─────────────────────────────────────────────────────────

import { isEs, onAppLocaleChange } from '../core/i18n.ts';
import type { AutoLoopAlgorithm, ZoneLoopEditorData } from '../core/types.ts';
import { createModalFocusTrap, type FocusTrap } from './modalFocusTrap.ts';
import { bindLoopControlEvents } from './loopEditor/bindControlEvents.ts';
import { drawLoopEditorCanvas } from './loopEditor/drawCanvas.ts';
import { loadLoopAudioFile, loadLoopDemoSustained } from './loopEditor/fileAndDemoOps.ts';
import { renderLoopModalHtml } from './loopEditor/templateHtml.ts';
import type { LoopEditorHost, LoopEditorModalContext } from './loopEditor/types.ts';

export type { LoopEditorModalContext } from './loopEditor/types.ts';

export class LoopEditorModal {
  private backdropEl: HTMLElement | null = null;
  private focusTrap: FocusTrap | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private readonly context: LoopEditorModalContext;

  private currentZoneId?: string;
  private currentRegionId?: string;
  private loopData: ZoneLoopEditorData | null = null;

  private zoomFactor = 1.0;
  private viewCenterNorm = 0.5;
  private snapZeroCrossing = true;
  private selectedAlgo: AutoLoopAlgorithm = 'pitch_periodic';
  private draggingHandle: 'start' | 'end' | null = null;

  constructor(context: LoopEditorModalContext) {
    this.context = context;
    onAppLocaleChange(() => {
      if (this.backdropEl) this.render();
    });
  }

  private host(): LoopEditorHost {
    const self = this;
    return {
      context: this.context,
      get backdropEl() { return self.backdropEl; },
      set backdropEl(v) { self.backdropEl = v; },
      get canvas() { return self.canvas; },
      set canvas(v) { self.canvas = v; },
      get currentZoneId() { return self.currentZoneId; },
      set currentZoneId(v) { self.currentZoneId = v; },
      get currentRegionId() { return self.currentRegionId; },
      set currentRegionId(v) { self.currentRegionId = v; },
      get loopData() { return self.loopData; },
      set loopData(v) { self.loopData = v; },
      get zoomFactor() { return self.zoomFactor; },
      set zoomFactor(v) { self.zoomFactor = v; },
      get viewCenterNorm() { return self.viewCenterNorm; },
      set viewCenterNorm(v) { self.viewCenterNorm = v; },
      get snapZeroCrossing() { return self.snapZeroCrossing; },
      set snapZeroCrossing(v) { self.snapZeroCrossing = v; },
      get selectedAlgo() { return self.selectedAlgo; },
      set selectedAlgo(v) { self.selectedAlgo = v; },
      get draggingHandle() { return self.draggingHandle; },
      set draggingHandle(v) { self.draggingHandle = v; },
      close: () => self.close(),
      render: () => self.render(),
      drawCanvas: () => self.drawCanvas(),
      syncInputs: () => self.syncInputs(),
      notifyLiveUpdate: () => self.notifyLiveUpdate(),
      loadAudioFile: (file) => self.loadAudioFile(file),
      loadDemoSustainedLoop: () => self.loadDemoSustainedLoop(),
    };
  }

  public open(target?: { zoneId?: string; regionId?: string }): void {
    if (this.backdropEl) return;
    this.currentZoneId = target?.zoneId;
    this.currentRegionId = target?.regionId;
    this.zoomFactor = 1.0;
    this.viewCenterNorm = 0.5;
    this.draggingHandle = null;

    const data = this.context.getLoopEditorData(this.currentZoneId, this.currentRegionId);
    this.loopData = data && data.monoPcm && data.monoPcm.length > 0 ? { ...data } : null;
    this.render();
  }

  public close(): void {
    this.context.onStopAudition?.();
    if (this.focusTrap) {
      this.focusTrap.deactivate();
      this.focusTrap = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
    }
    this.canvas = null;
  }

  public isOpen(): boolean {
    return Boolean(this.backdropEl);
  }

  public async loadAudioFile(file: File): Promise<void> {
    return loadLoopAudioFile(this.host(), file);
  }

  public loadDemoSustainedLoop(): void {
    loadLoopDemoSustained(this.host());
  }

  private render(): void {
    if (!this.backdropEl) {
      this.backdropEl = document.createElement('div');
      this.backdropEl.className = 'nmm-modal-backdrop nmm-loop-backdrop';
      document.body.appendChild(this.backdropEl);
      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl) this.close();
      });
    }

    const d = this.loopData;
    const hasAudio = Boolean(d && d.monoPcm && d.monoPcm.length > 0);
    const seamAnalysis =
      hasAudio && d ? this.context.loopTools.computeLoopSeamAnalysis(d.monoPcm, d.loopStart, d.loopEnd, 128) : null;
    const seamScore = seamAnalysis ? seamAnalysis.seamQualityPercent.toFixed(0) : '0';

    const h = this.host();
    this.backdropEl.innerHTML = renderLoopModalHtml(h, seamScore, isEs());

    if (!this.focusTrap && this.backdropEl) {
      this.focusTrap = createModalFocusTrap(this.backdropEl, {
        onEscape: () => this.close(),
        initialFocusSelector: '#btn-loop-modal-close',
      });
      this.focusTrap.activate();
    }

    bindLoopControlEvents(h);
    if (hasAudio) {
      requestAnimationFrame(() => this.drawCanvas());
    }
  }

  private notifyLiveUpdate(): void {
    if (!this.loopData) return;
    const d = this.loopData;
    this.context.onUpdateLiveLoopPoints?.(d.loopStart, d.loopEnd, d.sampleRate, d.loopMode !== 'no_loop');
  }

  private syncInputs(): void {
    if (!this.backdropEl || !this.loopData) return;
    const d = this.loopData;
    const inpStart = this.backdropEl.querySelector<HTMLInputElement>('#inp-loop-modal-start');
    const inpEnd = this.backdropEl.querySelector<HTMLInputElement>('#inp-loop-modal-end');
    const lblStartSec = this.backdropEl.querySelector<HTMLElement>('#lbl-loop-start-sec');
    const lblEndSec = this.backdropEl.querySelector<HTMLElement>('#lbl-loop-end-sec');
    if (inpStart) inpStart.value = String(d.loopStart);
    if (inpEnd) inpEnd.value = String(d.loopEnd);
    if (lblStartSec) lblStartSec.textContent = `${(d.loopStart / d.sampleRate).toFixed(3)}s`;
    if (lblEndSec) lblEndSec.textContent = `${(d.loopEnd / d.sampleRate).toFixed(3)}s`;
  }

  private drawCanvas(): void {
    drawLoopEditorCanvas(this.host());
  }
}
