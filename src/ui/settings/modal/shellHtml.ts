// ─────────────────────────────────────────────────────────
// SettingsModal — markup del shell (cabecera, pestanas y pie)
// ─────────────────────────────────────────────────────────

import { ICONS } from '../../icons';
import type { SettingsMainTab } from '../types';

interface SettingsShellView {
  es: boolean;
  activeMainTab: SettingsMainTab;
  aiEnabled: boolean;
  activeAiCount: number;
  deviceStatus: string;
  bodyHtml: string;
}

export function renderSettingsShell(view: SettingsShellView): string {
  const { es } = view;
  const badgeClass = view.aiEnabled ? 'badge-ai-on' : 'badge-muted';
  const badgeText = view.aiEnabled
    ? (es ? `IA: ${view.activeAiCount}/8 ETAPAS` : `AI: ${view.activeAiCount}/8 STAGES`)
    : (es ? '100% DSP (IA OFF)' : 'PURE DSP (AI OFF)');
  const generalActive = view.activeMainTab === 'general' ? 'is-active' : '';
  const aiActive = view.activeMainTab === 'ai' ? 'is-active' : '';

  return `
      <div class="ai-engine-modal-card settings-modal-card" role="dialog" aria-modal="true" aria-label="${es ? 'Ajustes Generales y Configuracion de Motor IA' : 'General Settings and AI Engine Configuration'}">
        <div class="nmm-modal-header ai-modal-header">
          <div class="nmm-modal-header-title">
            <span class="modal-icon">${ICONS.settings}</span>
            <span>${es ? 'AJUSTES Y MOTOR IA' : 'SETTINGS &amp; AI ENGINE'}</span>
            <span class="panel-badge ${badgeClass}" id="ai-active-badge">
              ${badgeText}
            </span>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-close-settings-modal" title="${es ? 'Cerrar (Esc)' : 'Close (Esc)'}">
            ${ICONS.close}
          </button>
        </div>

        <div class="ai-tabs-nav modal-primary-tabs">
          <button type="button" class="primary-tab-btn ${generalActive}" data-main-tab="general">
            <span class="primary-tab-icon">${ICONS.sliders}</span>
            <div class="primary-tab-text">
              <span class="primary-tab-title">General</span>
              <span class="primary-tab-tag">${es ? 'Temas, Idioma y Rutas' : 'Themes, Language &amp; Paths'}</span>
            </div>
          </button>
          <button type="button" class="primary-tab-btn ${aiActive}" data-main-tab="ai">
            <span class="primary-tab-icon">${ICONS.cpu}</span>
            <div class="primary-tab-text">
              <span class="primary-tab-title">${es ? 'IA' : 'AI'}</span>
              <span class="primary-tab-tag">${es ? 'Panel Unificado ABDSynths (Tareas, LLM Local, BYOK, Modelos)' : 'Unified ABDSynths Panel (Tasks, Local LLM, BYOK, Models)'}</span>
            </div>
          </button>
        </div>

        <div class="modal-body ai-modal-body">
          ${view.bodyHtml}
        </div>

        <div class="nmm-modal-footer ai-modal-footer">
          <div class="ai-footer-info">
            <span class="text-muted" id="ai-footer-device-status">
              ${view.deviceStatus}
            </span>
          </div>
          <div class="footer-right ai-footer-actions">
            <button type="button" class="btn btn-secondary" id="btn-cancel-settings-modal">${es ? 'Cerrar' : 'Close'}</button>
            <button type="button" class="btn btn-primary" id="btn-apply-settings-modal">${es ? 'Aplicar Ajustes' : 'Apply Settings'}</button>
          </div>
        </div>
      </div>
    `;
}
