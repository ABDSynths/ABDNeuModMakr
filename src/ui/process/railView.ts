import { tApp } from '../../core/i18n';
import { ICONS } from '../icons';
import { escAttr } from '../escape';
import type { ProcessPanelState, SufficientDataStatus } from './types';
import type { ProcessViewData } from './viewData';

/** Rail colapsado (56 px): toggle, CTA mini e iconos de estado. */
export function renderRail(state: ProcessPanelState, view: ProcessViewData, status: SufficientDataStatus): string {
  return `
        <div class="process-panel-rail">
          <!-- 1. Expand Toggle Button -->
          <button
            type="button"
            class="btn-rail-toggle"
            id="btn-expand-sidebar"
            title="${escAttr(tApp('processPanel.railExpandTitle'))}"
            aria-label="${escAttr(tApp('processPanel.railExpandTitle'))}"
          >
            ${ICONS.chevronRight || '»'}
          </button>

          <!-- 2. High Visibility Mini Generate Button -->
          <button
            type="button"
            class="btn-rail-cta ${status.canGenerate ? 'is-ready' : ''}"
            id="btn-cta-process-mini"
            ${status.canGenerate ? '' : 'disabled'}
            title="${escAttr(status.tooltip)}"
            aria-label="${escAttr(status.tooltip)}"
          >
            ${ICONS.play}
          </button>

          <div class="rail-divider"></div>

          <!-- 3. Model Identity Icon -->
          <button
            type="button"
            class="rail-icon-btn"
            id="rail-btn-model"
            title="${escAttr(tApp('processPanel.railIdentityTitle'))} — #${String(state.currentConfig.modelNumber).padStart(3, '0')}: &quot;${escAttr(view.activeName)}&quot;"
          >
            ${ICONS.settings}
          </button>

          <!-- 4. Mode Icon -->
          <button
            type="button"
            class="rail-icon-btn ${view.isExt ? 'is-extended' : ''}"
            id="rail-btn-mode"
            title="${view.isExt ? (view.es ? 'Modo Extendido 2D (HD Multi-Capa)' : 'Extended 2D (HD Multi-Layer)') : (view.es ? 'Modo Clásico 1:1 Hardware' : 'Classic 1:1 Hardware')}"
          >
            ${ICONS.piano}
          </button>

          <!-- 5. Complexity & DSP Engine Icon -->
          <button
            type="button"
            class="rail-icon-btn"
            id="rail-btn-engine"
            title="${escAttr(tApp('processPanel.railEngineTitle'))} — L${state.currentConfig.complexity} (${view.recDepth})"
          >
            ${ICONS.cpu}
          </button>

          <!-- 6. Acoustic Parameter Set Icon -->
          <button
            type="button"
            class="rail-icon-btn"
            id="rail-btn-param"
            title="Parameter Set #${state.currentConfig.parameterSet}: ${escAttr(view.activeSet.name)}"
          >
            ${ICONS.layers}
          </button>

          <!-- 7. Metadata & Tags Icon -->
          <button
            type="button"
            class="rail-icon-btn ${view.tagCount > 0 ? 'has-tags' : ''}"
            id="rail-btn-metadata"
            title="${escAttr(tApp('processPanel.railMetadataTitle'))} (${view.tagCount} tags)"
          >
            ${ICONS.database}
          </button>

          <!-- 8. Cover Artwork Icon -->
          <button
            type="button"
            class="rail-icon-btn ${state.currentConfig.coverArtwork ? 'has-cover' : ''}"
            id="rail-btn-artwork"
            title="${escAttr(tApp('processPanel.railArtworkTitle'))}"
          >
            ${state.currentConfig.coverArtwork ? `<img src="${escAttr(state.currentConfig.coverArtwork.webpDataUrl)}" class="rail-cover-thumb" alt="Cover" />` : ICONS.wave}
          </button>

          <!-- 9. AI Engine Status Icon -->
          <button
            type="button"
            class="rail-icon-btn ${view.isAi ? 'is-ai-active' : ''}"
            id="rail-btn-ai"
            title="${escAttr(view.aiStatus.tooltip)}"
          >
            ${view.isAi ? ICONS.ai : ICONS.sliders}
          </button>
        </div>
      `;
}
