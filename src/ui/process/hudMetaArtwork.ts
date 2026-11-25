import { tApp } from '../../core/i18n';
import { ICONS } from '../icons';
import { escAttr, escHtml } from '../escape';
import type { ProcessPanelState } from './types';
import type { ProcessViewData } from './viewData';

/** Bloques 2 y 3 del HUD: metadatos, portada y estado de asistencia IA. */
export function renderHudMetaArtwork(state: ProcessPanelState, view: ProcessViewData): string {
  const meta = state.currentConfig.extendedMetadata ?? {};
  return `
          <!-- Block 2: Extended Metadata + Cover Artwork -->
          <div class="hud-dense-pair">
            <div class="hud-card ${!view.isExt ? 'is-conditioned-muted' : ''}" id="hud-card-metadata" title="${!view.isExt ? (view.es ? 'Exclusivo de Modo Extendido (HD) • Clic para inspeccionar' : 'Exclusive to Extended Mode (HD) • Click to inspect') : escAttr(tApp('processPanel.railMetadataTitle'))}">
              <div class="hud-card-header">
                <span class="hud-card-label">
                  ${ICONS.database} ${escHtml(tApp('processPanel.cardMetadataTitle'))}
                  ${!view.isExt ? `<span class="cond-reason-badge is-extended-only">${view.es ? 'EXT' : 'EXT'}</span>` : ''}
                </span>
                <button type="button" class="btn-hud-link" id="btn-hud-edit-metadata">${view.editLabel}</button>
              </div>
              <div class="hud-card-body">
                <div class="hud-meta-preview">
                  ${
                    meta.author || meta.version || meta.license
                      ? `<div class="hud-meta-chips">
                          ${meta.author ? `<span class="meta-tag-chip">${escHtml(meta.author)}</span>` : ''}
                          ${meta.version ? `<span class="meta-tag-chip">v${escHtml(meta.version)}</span>` : ''}
                        </div>`
                      : `<span class="text-muted">${view.es ? 'Sin autor/licencia.' : 'No metadata yet.'}</span>`
                  }
                  <div class="hud-tags-count-row">
                    <span class="hud-tag-count-label">${view.tagCount} ${view.es ? 'Tags' : 'Tags'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="hud-card ${!view.isExt ? 'is-conditioned-muted' : ''}" id="hud-card-artwork" data-ai-target="process-cover-box" title="${!view.isExt ? (view.es ? 'Exclusivo de Modo Extendido (HD) • Clic para inspeccionar' : 'Exclusive to Extended Mode (HD) • Click to inspect') : escAttr(tApp('processPanel.railArtworkTitle'))}">
              <div class="hud-card-header">
                <span class="hud-card-label">
                  ${ICONS.palette} ${escHtml(tApp('processPanel.cardArtworkTitle'))}
                </span>
                <div class="hud-card-header-actions">
                  <button type="button" class="btn-hud-link" id="btn-hud-ai-artwork" ${!view.isExt ? 'disabled' : ''} title="${!view.isExt ? (view.es ? 'Solo disponible en Modo Extendido' : 'Only available in Extended Mode') : (view.es ? 'Generar Portada con IA (Fase 20)' : 'Generate Cover with AI (Fase 20)')}">${ICONS.sparkle || ICONS.ai} IA</button>
                  <button type="button" class="btn-hud-link" id="btn-hud-edit-artwork">${view.editLabel}</button>
                </div>
              </div>
              <div class="hud-card-body">
                <div class="hud-artwork-row">
                  ${
                    state.isConvertingCover
                      ? `<div class="hud-cover-placeholder">${ICONS.spinner}</div><div class="hud-artwork-meta"><strong>${view.es ? 'Convirtiendo...' : 'Converting...'}</strong></div>`
                      : state.currentConfig.coverArtwork
                        ? `<img src="${escAttr(state.currentConfig.coverArtwork.webpDataUrl)}" class="hud-cover-thumb" alt="Model Cover" /><div class="hud-artwork-meta"><strong>512×512 WebP</strong></div>`
                        : `<div class="hud-cover-placeholder">${ICONS.wave}</div><div class="hud-artwork-meta"><span class="text-muted">${view.es ? 'Sin portada.' : 'No cover.'}</span></div>`
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Block 3: AI Engine Assistance Status -->
          <div class="hud-card" id="hud-card-ai" title="${escAttr(view.aiStatus.tooltip)}">
            <div class="hud-card-header">
              <span class="hud-card-label">${ICONS.ai} ${escHtml(tApp('processPanel.cardAiTitle'))}</span>
              <button type="button" class="btn-hud-link" id="btn-hud-edit-ai">${view.settingsLabel}</button>
            </div>
            <div class="hud-card-body">
              <div class="ai-status-row">
                <span class="ai-status-badge ${view.isAi ? 'badge-ai-active' : 'badge-ai-off'}">
                  ${view.isAi ? `${ICONS.ai} <span>${escHtml(view.aiStatus.cardBadgeText)}</span>` : `${ICONS.cpu} <span>${escHtml(view.aiStatus.cardBadgeText)}</span>`}
                </span>
                <span class="text-muted">${escHtml(view.aiStatus.cardSubtitle)}</span>
              </div>
            </div>
          </div>`;
}
