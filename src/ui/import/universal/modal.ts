// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Smart Import Modal (Fase 18.8)
// Lifecycle orchestrator (Oleada 2E): vista y eventos viven en módulos
// bajo src/ui/import/universal/*.
// ─────────────────────────────────────────────────────────

import type { ImportPreflightReport } from '../../../core/import/importPreflight.ts';
import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import { getAppLocale, onAppLocaleChange } from '../../../core/i18n.ts';
import { fromImportPreflightReport } from '../../preflightGateView.ts';
import { createModalFocusTrap } from '../../modalFocusTrap.ts';
import type { FocusTrap } from '../../modalFocusTrap.ts';
import { bindEvents } from './bindEvents.ts';
import { handleFileSelection } from './fileSelection.ts';
import { renderDropZoneView, renderInspectingState } from './dropZoneView.ts';
import { renderPreflightView } from './preflightView.ts';
import {
  renderErrorBanner,
  renderImportFooter,
  renderModalShell,
} from './renderShell.ts';
import type { ImportModalHost, UniversalImportModalContext } from './types.ts';

export class UniversalImportModal implements ImportModalHost {
  readonly context: UniversalImportModalContext;
  backdropEl: HTMLElement | null = null;
  focusTrap: FocusTrap | null = null;

  isInspecting = false;
  inspectionError: string | null = null;
  parsedPreset: ParsedSamplerPreset | null = null;
  preflightReport: ImportPreflightReport | null = null;
  rawFileBuffer: ArrayBuffer | null = null;
  rawFilename = '';

  // Preflight user choice checkboxes
  optAutoExtend = true;
  optAdaptVelocity = true;
  optSwitchToExtended = false;

  constructor(context: UniversalImportModalContext) {
    this.context = context;
    onAppLocaleChange(() => {
      if (this.backdropEl) {
        this.render();
      }
    });
  }

  public open(): void {
    this.resetState();
    this.render();
  }

  /** Open with files from a global drop, running inspection and preflight. */
  public openWithFiles(files: FileList | File[]): void {
    this.open();
    const first = Array.from(files)[0];
    if (first) void handleFileSelection(this, first, files);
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
    this.resetState();
  }

  public isOpen(): boolean {
    return Boolean(this.backdropEl);
  }

  public resetState(): void {
    this.isInspecting = false;
    this.inspectionError = null;
    this.parsedPreset = null;
    this.preflightReport = null;
    this.rawFileBuffer = null;
    this.rawFilename = '';
    this.optAutoExtend = true;
    this.optAdaptVelocity = true;
    this.optSwitchToExtended = false;
  }

  public render(): void {
    if (!this.backdropEl) {
      this.backdropEl = document.createElement('div');
      this.backdropEl.className = 'nmm-modal-backdrop universal-import-modal-backdrop';
      document.body.appendChild(this.backdropEl);

      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl && !this.isInspecting) this.close();
      });
    }

    const isEs = getAppLocale() === 'es';
    const currentMode = this.context.getCurrentWorkingMode();
    const activeGateModel =
      this.preflightReport && this.parsedPreset
        ? fromImportPreflightReport(this.preflightReport, this.parsedPreset, currentMode, {
            autoExtendOuterZones: this.optAutoExtend,
            adaptVelocityLayers: this.optAdaptVelocity,
            switchToExtendedMode: this.optSwitchToExtended,
          })
        : null;

    const bodyHtml = this.isInspecting
      ? renderInspectingState(isEs)
      : this.preflightReport && this.parsedPreset && activeGateModel
        ? renderPreflightView(
            this,
            this.preflightReport,
            this.parsedPreset,
            currentMode,
            activeGateModel,
            isEs
          )
        : renderDropZoneView(isEs);

    const footerHtml = renderImportFooter({
      isEs,
      isInspecting: this.isInspecting,
      cancelLabel: activeGateModel ? activeGateModel.adjustLabel : isEs ? 'Cancelar' : 'Cancel',
      showChopper: Boolean(
        this.preflightReport?.isSliceChain && this.context.onOpenInAudioChopper
      ),
      showProceed: Boolean(this.preflightReport?.canImport && activeGateModel),
      continueLabel: activeGateModel ? activeGateModel.continueLabel : '',
    });

    this.backdropEl.innerHTML = renderModalShell({
      isEs,
      isInspecting: this.isInspecting,
      bodyHtml,
      errorHtml: this.inspectionError ? renderErrorBanner(this.inspectionError) : '',
      footerHtml,
    });

    if (!this.focusTrap && this.backdropEl) {
      this.focusTrap = createModalFocusTrap(this.backdropEl, {
        onEscape: () => {
          if (!this.isInspecting) this.close();
        },
        initialFocusSelector: this.preflightReport ? '#btn-uimport-proceed' : '#uimport-file-input',
      });
      this.focusTrap.activate();
    }

    bindEvents(this);
  }
}
