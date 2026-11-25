// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: modal shell & footer
// ─────────────────────────────────────────────────────────

import { escHtml } from '../../escape.ts';
import { MUSICIAN_TERMS } from '../../preflightGateView.ts';
import { ICONS } from '../../icons.ts';

export interface ModalShellInput {
  isEs: boolean;
  isInspecting: boolean;
  bodyHtml: string;
  errorHtml: string;
  footerHtml: string;
}

export interface ImportFooterInput {
  isEs: boolean;
  isInspecting: boolean;
  cancelLabel: string;
  showChopper: boolean;
  showProceed: boolean;
  continueLabel: string;
}

export function renderErrorBanner(message: string): string {
  return `
            <div class="uimport-error-banner">
              <span class="error-icon">${ICONS.alert}</span>
              <div class="error-msg">${escHtml(message)}</div>
            </div>
          `;
}

export function renderImportFooter(input: ImportFooterInput): string {
  const { isEs, isInspecting } = input;
  return `
          <div class="footer-right">
          <button type="button" class="btn btn-outline" id="btn-uimport-cancel" ${isInspecting ? 'disabled' : ''}>
            ${escHtml(input.cancelLabel)}
          </button>
          ${
            input.showChopper
              ? `
              <button type="button" class="btn btn-secondary" id="btn-uimport-chopper">
                ${ICONS.wave} ${isEs ? 'Abrir en Audio Chopper' : 'Open in Audio Chopper'}
              </button>
            `
              : ''
          }
          ${
            input.showProceed
              ? `
              <button type="button" class="btn btn-primary" id="btn-uimport-proceed">
                ${ICONS.check} ${escHtml(input.continueLabel)}
              </button>
            `
              : ''
          }
          </div>
          `;
}

export function renderModalShell(input: ModalShellInput): string {
  const { isEs, isInspecting } = input;
  return `
      <div class="nmm-modal-window universal-import-modal-window" role="dialog" aria-modal="true" aria-labelledby="universal-import-title">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.folder}</span>
            <h2 id="universal-import-title">${isEs ? 'Importación Universal Inteligente' : 'Universal Smart Import'}</h2>
            <span class="panel-badge badge-ai-on">${escHtml(MUSICIAN_TERMS.preflightImport)}</span>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-uimport-close" aria-label="${isEs ? 'Cerrar' : 'Close'}" ${isInspecting ? 'disabled' : ''}>
            ${ICONS.close}
          </button>
        </header>

        <div class="nmm-modal-body nmm-modal-scroll-body">
          ${input.bodyHtml}
          ${input.errorHtml}
        </div>

        <footer class="nmm-modal-footer">
          ${input.footerHtml}
        </footer>
      </div>
    `;
}
