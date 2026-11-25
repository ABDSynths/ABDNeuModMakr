// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: shell del modal (header, grid, footer)
// ─────────────────────────────────────────────────────────

import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { resolveGenerateDeclaration } from './declarations.ts';
import { renderControlsColumn } from './renderControls.ts';
import { renderPreviewColumn } from './renderPreview.ts';
import type { CoverContextSummary, CoverModalHost } from './types.ts';

export function renderModalShell(
  host: CoverModalHost,
  isEs: boolean,
  summary: CoverContextSummary
): string {
  const generateDecl = resolveGenerateDeclaration(host.selectedProvider);

  return `
      <div class="nmm-modal-window ai-cover-modal-window" role="dialog" aria-modal="true" aria-labelledby="ai-cover-title">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.palette}</span>
            <h2 id="ai-cover-title">${isEs ? 'Generador IA de Portadas de Modelo' : 'AI Cover Artwork Generator'}</h2>
            <span class="panel-badge badge-ai-on">${isEs ? 'NEURONAL Y PROCEDURAL' : 'NEURAL & PROCEDURAL'}</span>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-ai-cover-close" aria-label="${isEs ? 'Cerrar' : 'Close'}" ${host.isGenerating ? 'disabled' : ''}>
            ${ICONS.close}
          </button>
        </header>

        <div class="nmm-modal-body nmm-modal-body-fill">
          <div class="ai-cover-grid">
            <!-- Left: Artwork Preview & Actions -->
            ${renderPreviewColumn(host, isEs)}

            <!-- Right: Controls, Style, Prompt & Provider -->
            ${renderControlsColumn(host, isEs, summary)}
          </div>
        </div>

        <footer class="nmm-modal-footer">
          <div class="footer-right">
          <button type="button" class="btn btn-outline" id="btn-ai-cover-cancel" ${host.isGenerating ? 'disabled' : ''}>
            ${isEs ? 'Cerrar' : 'Close'}
          </button>
          <button type="button" class="btn btn-primary btn-ai-generate-main" id="btn-ai-cover-generate" ${host.isGenerating ? 'disabled' : ''} title="${escAttr(generateDecl.buttonTooltip)}">
            ${host.isGenerating ? ICONS.spinner : ICONS.sparkle}
            ${host.isGenerating ? (isEs ? 'Generando Portada...' : 'Generating Artwork...') : escHtml(generateDecl.buttonLabel)}
          </button>
          </div>
        </footer>
      </div>
    `;
}
