import { tApp } from '../../core/i18n';
import { ICONS } from '../icons';
import { escAttr, escHtml } from '../escape';
import type { SufficientDataStatus } from './types';

/** Cabecera del panel expandido y CTA primaria fija (Fase 43 ergonomía 1280x720). */
export function renderExpandedHeader(status: SufficientDataStatus): string {
  return `
        <!-- Panel Header with Configure & Collapse buttons -->
        <div class="panel-header">
          <div class="panel-header-title">
            <span class="panel-badge">${escHtml(tApp('processPanel.headerBadge'))}</span>
            <span class="panel-caption">${escHtml(tApp('processPanel.headerSubtitle'))}</span>
          </div>
          <div class="panel-header-actions">
            <button
              type="button"
              class="btn btn-xs btn-primary"
              id="btn-header-open-wizard"
              data-ai-target="nav-musician-wizard"
              title="${escAttr(tApp('processPanel.btnWizardTitle'))}"
            >
              ${ICONS.sparkle} ${escHtml(tApp('processPanel.btnWizard'))}
            </button>
            <button
              type="button"
              class="btn btn-xs btn-outline btn-open-export-dest"
              id="btn-header-open-export"
              title="${escAttr(tApp('processPanel.btnExportTitle'))}"
            >
              ${ICONS.database} ${escHtml(tApp('processPanel.btnExport'))}
            </button>
            <button
              type="button"
              class="btn btn-xs btn-outline btn-open-model-config"
              id="btn-header-open-config"
              title="${escAttr(tApp('processPanel.btnConfigureTitle'))}"
            >
              ${ICONS.settings} ${escHtml(tApp('processPanel.btnConfigure'))}
            </button>
            <button
              type="button"
              class="btn-hud-icon btn-collapse-panel"
              id="btn-collapse-sidebar"
              title="${escAttr(tApp('processPanel.btnCollapseTitle'))}"
              aria-label="${escAttr(tApp('processPanel.btnCollapseTitle'))}"
            >
              ${ICONS.chevronLeft || '«'}
            </button>
          </div>
        </div>

        <!-- 0. Pinned Primary Action: Generate Button -->
        <div class="process-cta-box">
          <button
            type="button"
            class="btn btn-primary btn-cta-process"
            id="btn-cta-process"
            data-ai-target="process-start-btn"
            ${status.canGenerate ? '' : 'disabled'}
            title="${escAttr(status.tooltip)}"
          >
            <span class="btn-icon">${ICONS.play}</span>
            <span>${escHtml(tApp('processPanel.ctaGenerate'))}</span>
          </button>
          <p class="cta-notice ${status.canGenerate ? 'is-ready' : 'is-warning'}" id="cta-process-notice">
            ${escHtml(status.notice)}
          </p>
        </div>`;
}
