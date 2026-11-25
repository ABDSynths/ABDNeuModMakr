// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Multi-Format Sampler Export Modal (shell, Oleada 2L)
//
// Interactive preflight inspection & simultaneous multi-format raw exporter dialog:
// 1. Nombre del Banco / Preset y Metadatos (Primero)
// 2. Configuración de Audio y Empaquetado (Segundo)
// 3. Formatos de Sampler Destino — 37 formatos con exportación simple o simultánea (Tercero)
//
// La vista, los eventos, el estado y la ejecución viven en ./rawSamplerExport/.
// ─────────────────────────────────────────────────────────

import type { RawSamplerFormat, RawSamplerPreflightReport } from '../core/export/rawSamplerTypes.ts';
import { SAMPLER_FORMAT_METADATA } from '../core/export/rawSamplerPreflight.ts';
import { getAppLocale, onAppLocaleChange } from '../core/i18n.ts';
import { fromRawSamplerPreflightReport } from './preflightGateView.ts';
import { createModalFocusTrap, type FocusTrap } from './modalFocusTrap.ts';
import { buildExportOptions, createRawSamplerExportState } from './rawSamplerExport/state.ts';
import { renderRawSamplerShell } from './rawSamplerExport/shellHtml.ts';
import { bindRawSamplerEvents } from './rawSamplerExport/bindEvents.ts';
import { runRawSamplerExport } from './rawSamplerExport/exportRun.ts';
import type { RawSamplerExportModalContext } from './rawSamplerExport/types.ts';

export type { RawSamplerExportModalContext } from './rawSamplerExport/types.ts';
export { ALL_EXPORTABLE_SAMPLER_FORMATS } from './rawSamplerExport/formats.ts';

export class RawSamplerExportModal {
  private backdropEl: HTMLElement | null = null;
  private readonly context: RawSamplerExportModalContext;
  private readonly state = createRawSamplerExportState();
  private focusTrap: FocusTrap | null = null;
  private currentReport: RawSamplerPreflightReport | null = null;

  constructor(context: RawSamplerExportModalContext) {
    this.context = context;
    onAppLocaleChange(() => {
      if (this.backdropEl) {
        this.render();
      }
    });
  }

  public open(initialFormat?: RawSamplerFormat): void {
    if (initialFormat) {
      this.state.currentFormat = initialFormat;
      this.state.selectedFormats = new Set([initialFormat]);
    } else if (this.state.selectedFormats.size === 0) {
      this.state.selectedFormats = new Set([this.state.currentFormat]);
    }
    const session = this.context.core.getSession();
    this.state.bankName =
      session?.processConfig.expandedName || session?.processConfig.modelName || 'SamplerBank';
    this.state.author = session?.processConfig.extendedMetadata?.author || 'ABDNeuModMakr User';
    this.state.license = session?.processConfig.extendedMetadata?.license || 'CC-BY 4.0';

    this.updatePreflightReport();
    this.render();
  }

  public close(): void {
    if (this.focusTrap) {
      this.focusTrap.deactivate();
      this.focusTrap = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
    }
  }

  private updatePreflightReport(): void {
    this.currentReport = this.context.core.analyzeRawSamplerPreflight(
      buildExportOptions(this.state)
    );
  }

  private render(): void {
    const report = this.currentReport;
    if (!report) return;

    const isEs = getAppLocale() === 'es';
    if (!this.backdropEl) {
      this.backdropEl = document.createElement('div');
      this.backdropEl.className = 'nmm-modal-backdrop';
      document.body.appendChild(this.backdropEl);

      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl && !this.state.isExporting) this.close();
      });
    }

    const meta = SAMPLER_FORMAT_METADATA[this.state.currentFormat];
    const gate = fromRawSamplerPreflightReport(report, meta, {
      resolution: this.state.resolution,
      sampleRate: this.state.sampleRate,
      normalization: this.state.normalization,
      layout: this.state.layout,
    });

    this.backdropEl.innerHTML = renderRawSamplerShell({
      state: this.state,
      context: this.context,
      meta,
      gate,
      isEs,
    });

    if (!this.focusTrap) {
      this.focusTrap = createModalFocusTrap(this.backdropEl, {
        onEscape: () => {
          if (!this.state.isExporting) this.close();
        },
      });
      this.focusTrap.activate();
    }

    bindRawSamplerEvents({
      state: this.state,
      backdrop: this.backdropEl,
      close: () => this.close(),
      rerender: () => this.render(),
      updateReport: () => this.updatePreflightReport(),
      runExport: () => void this.handleExport(),
      onBack: this.context.onBack,
    });
  }

  private async handleExport(): Promise<void> {
    await runRawSamplerExport({
      state: this.state,
      context: this.context,
      canExport: Boolean(this.currentReport?.canExport),
      rerender: () => this.render(),
      close: () => this.close(),
    });
  }
}
