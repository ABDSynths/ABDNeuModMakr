// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: columna de vista previa
// ─────────────────────────────────────────────────────────

import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import type { CoverModalHost } from './types.ts';

export function renderPreviewColumn(host: CoverModalHost, isEs: boolean): string {
  const { currentArtwork, isGenerating, generationStatusText } = host;

  return `
            <div class="ai-cover-preview-col">
              <div class="ai-cover-frame ${isGenerating ? 'is-generating' : ''}">
                ${
                  isGenerating
                    ? `
                  <div class="ai-cover-generating-state">
                    <div class="neural-pulse-spinner">${ICONS.sparkle}</div>
                    <strong class="generating-title">${isEs ? 'Sintetizando Portada Neuronal...' : 'Synthesizing Neural Artwork...'}</strong>
                    <span class="nmm-hint">${escHtml(generationStatusText || (isEs ? 'Renderizando ondas acústicas...' : 'Rendering acoustic soundwaves...'))}</span>
                  </div>
                `
                    : currentArtwork
                      ? `
                  <img src="${escAttr(currentArtwork.webpDataUrl)}" alt="${isEs ? 'Vista previa de portada' : 'Cover Preview'}" class="ai-cover-img" />
                  <div class="ai-cover-badge-meta">
                    <span>${currentArtwork.width}×${currentArtwork.height} WebP</span>
                    <span>${Math.round(currentArtwork.byteLength / 1024)} KB</span>
                  </div>
                `
                      : `
                  <div class="ai-cover-empty-placeholder">
                    <div class="placeholder-icon">${ICONS.wave}</div>
                    <strong>${isEs ? 'Listo para Generar' : 'Ready to Generate'}</strong>
                    <span>${isEs ? 'Selecciona un estilo artístico y pulsa Generar abajo' : 'Select an artistic style and click Generate below'}</span>
                  </div>
                `
                }
              </div>

              ${
                currentArtwork && !isGenerating
                  ? `
                <div class="ai-cover-actions-bar">
                  <button type="button" class="btn btn-primary btn-sm flex-1" id="btn-ai-cover-apply" title="${isEs ? 'Aplicar esta imagen como portada del modelo' : 'Apply this artwork as model cover'}">
                    ${ICONS.check} ${isEs ? 'Aceptar y Aplicar como Portada' : 'Accept & Apply as Model Cover'}
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" id="btn-ai-cover-download" title="${isEs ? 'Descargar imagen WebP' : 'Download WebP image'}">
                    ${ICONS.download} ${isEs ? 'Descargar' : 'Download'}
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" id="btn-ai-cover-regen" title="${isEs ? 'Generar otra variación' : 'Generate another variation'}">
                    ${ICONS.refresh} ${isEs ? 'Regenerar' : 'Regenerate'}
                  </button>
                </div>
              `
                  : ''
              }
            </div>`;
}
