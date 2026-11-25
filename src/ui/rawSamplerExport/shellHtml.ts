// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: composición de la ventana
// ─────────────────────────────────────────────────────────

import type { CommonPreflightGateModel, RawSamplerFormatMetaInfo } from '../preflightGateView.ts';
import { renderCommonPreflightGate } from '../preflightGateView.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { renderRawSamplerHeader, renderRawSamplerSettings } from './shellSettings.ts';
import type { RawSamplerExportState } from './state.ts';
import type { RawSamplerExportModalContext } from './types.ts';

interface RawSamplerShellProps {
  state: RawSamplerExportState;
  context: RawSamplerExportModalContext;
  meta: RawSamplerFormatMetaInfo;
  gate: CommonPreflightGateModel;
  isEs: boolean;
}

export function renderRawSamplerShell(props: RawSamplerShellProps): string {
  const { state, context, meta, gate, isEs } = props;
  const selectedCount = Math.max(1, state.selectedFormats.size);
  const continueBtnLabel =
    selectedCount > 1
      ? isEs
        ? `Exportar ${selectedCount} Formatos Simultáneamente`
        : `Export ${selectedCount} Formats Simultaneously`
      : gate.continueLabel;
  const workingMode = context.core.getSession()?.processConfig.workingMode || 'classic';

  return `
      <div class="nmm-modal-window nmm-modal-xl" role="dialog" aria-modal="true" aria-label="${isEs ? 'Exportar banco a formato sampler' : 'Export bank to sampler format'}">
        ${renderRawSamplerHeader(isEs)}

        <div class="raw-export-body">
          <div class="raw-settings">${renderRawSamplerSettings({ state, selectedCount, isEs })}</div>

          <div class="raw-preflight">
            <div class="triage-summary">
              <span>${ICONS.database}</span>
              <div>
                <p><strong>${escHtml(meta.title)}</strong> ${selectedCount > 1 ? `<span class="badge badge-info">${isEs ? `+${selectedCount - 1} formato(s) más en cola` : `+${selectedCount - 1} more format(s) queued`}</span>` : ''}</p>
                <p>${escHtml(meta.description)}</p>
              </div>
            </div>

            ${renderCommonPreflightGate(gate)}
          </div>
        </div>

        <footer class="nmm-modal-footer">
          <div class="footer-left">
            <span class="triage-count">${isEs ? 'Modo:' : 'Mode:'} <strong>${workingMode}</strong> | ${isEs ? 'Salida:' : 'Output:'} <strong>${selectedCount > 1 ? (isEs ? `${selectedCount} formatos simultáneos` : `${selectedCount} simultaneous formats`) : meta.extension}</strong></span>
          </div>
          <div class="footer-right">
            <button type="button" id="btn-cancel-sampler-export" class="btn btn-ghost" title="${isEs ? 'Volver al selector de destinos de exportación' : 'Back to export destination selector'}">${context.onBack ? (isEs ? '← Volver a Exportar Instrumento' : '← Back to Export Instrument') : gate.adjustLabel}</button>
            <button type="button" id="btn-run-sampler-export" class="btn btn-primary" ${!gate.canContinue || state.isExporting ? 'disabled' : ''}>
              ${state.isExporting ? (isEs ? 'Exportando y Empaquetando…' : 'Exporting &amp; Packaging…') : continueBtnLabel}
            </button>
          </div>
        </footer>
      </div>`;
}
