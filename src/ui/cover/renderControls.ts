// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: columna de controles
// ─────────────────────────────────────────────────────────

import { ARTWORK_STYLES } from '../../core/ai/ModelArtworkGenerator.ts';
import { escAttr, escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { resolveLlmPromptDeclaration } from './declarations.ts';
import { ARTWORK_PROVIDERS } from './providers.ts';
import { getProviderKeyStatus } from './providerKeyStatus.ts';
import type { CoverContextSummary, CoverModalHost } from './types.ts';

export function renderControlsColumn(
  host: CoverModalHost,
  isEs: boolean,
  summary: CoverContextSummary
): string {
  const providerStatus = getProviderKeyStatus(host.selectedProvider);
  const llmPromptDecl = resolveLlmPromptDeclaration();

  return `
            <div class="ai-cover-controls-col">
              <!-- Context Card -->
              <div class="ai-ctrl-card">
                <div class="nmm-title-row">
                  <strong>${ICONS.cpu} ${isEs ? 'Perfil Tímbrico Acústico' : 'Acoustic Timbre Profile'}</strong>
                  <span class="text-muted">${isEs ? 'Destino:' : 'Target:'} ${escHtml(summary.expandedName)}</span>
                </div>
                <div class="ai-tags-row">
                  <span class="val-pill">${isEs ? 'Modelo:' : 'Model:'} <strong>${escHtml(summary.modelName)}</strong></span>
                  <span class="val-pill">Set: <strong>#${summary.parameterSet}</strong></span>
                  <span class="val-pill">${isEs ? 'Categoría:' : 'Category:'} <strong>${escHtml(summary.category)}</strong></span>
                  <span class="val-pill">${isEs ? 'Salida:' : 'Output:'} <strong>512×512 WebP</strong></span>
                </div>
              </div>

              <!-- Style Selector -->
              <div class="ai-ctrl-card">
                <div class="nmm-title-row">
                  <strong>${ICONS.palette} ${isEs ? 'Estilo Estético Artístico' : 'Artistic Aesthetic Style'}</strong>
                  <span class="text-muted">${isEs ? 'Paleta visual y género de síntesis' : 'Visual palette and synthesis genre'}</span>
                </div>
                <div class="ai-styles-grid">
                  ${ARTWORK_STYLES.map(
                    (style) => `
                    <button type="button" class="btn-style-pill ${host.selectedStyle === style.id ? 'is-selected' : ''}" data-style="${style.id}">
                      <div class="style-title">${escHtml(style.name)}</div>
                      <div class="style-desc">${escHtml(style.description)}</div>
                    </button>
                  `
                  ).join('')}
                </div>
              </div>

              <!-- Prompt Editor -->
              <div class="ai-ctrl-card">
                <div class="nmm-title-row">
                  <label for="txt-ai-prompt"><strong>${ICONS.edit} ${isEs ? 'Prompt Acústico' : 'Acoustic Prompt'}</strong></label>
                  <div class="ai-prompt-actions cfg-inline-row">
                    <button
                      type="button"
                      class="btn btn-xs btn-outline"
                      id="btn-enhance-prompt-llm"
                      title="${escAttr(llmPromptDecl.buttonTooltip)}"
                      ${host.isEnhancingPrompt ? 'disabled' : ''}
                    >
                      ${host.isEnhancingPrompt ? `${ICONS.spinner} ${isEs ? 'Enriqueciendo...' : 'Enhancing...'}` : `${ICONS.sparkle} ${escHtml(llmPromptDecl.buttonLabel)}`}
                    </button>
                    <button type="button" class="btn btn-xs btn-outline" id="btn-reset-prompt" title="${isEs ? 'Restablecer prompt acústico por defecto' : 'Reset prompt to acoustic default'}">
                      ${ICONS.refresh} ${isEs ? 'Restablecer' : 'Reset'}
                    </button>
                  </div>
                </div>
                <textarea
                  id="txt-ai-prompt"
                  class="form-control ai-prompt-textarea"
                  rows="3"
                  placeholder="${isEs ? 'Descripción acústica usada para la generación...' : 'Acoustic description used for diffusion...'}"
                >${escHtml(summary.promptText)}</textarea>
              </div>

              <!-- Provider Selection -->
              <div class="ai-ctrl-card">
                <div class="nmm-title-row">
                  <strong>${ICONS.sparkle} ${isEs ? 'Motor Generativo / Proveedor' : 'Generative Engine / Provider'}</strong>
                  <span class="text-muted">${isEs ? 'Elige procedural offline, bridge local o Cloud BYOK privado' : 'Select offline procedural, local bridge or private Cloud BYOK'}</span>
                </div>
                <div class="ai-styles-grid ai-providers-grid">
                  ${ARTWORK_PROVIDERS.map(
                    (provider) => `
                    <button
                      type="button"
                      class="btn-style-pill btn-provider-pill ${host.selectedProvider === provider.id ? 'is-selected' : ''}"
                      data-provider="${provider.id}"
                      title="${escAttr(provider.name)}: ${escAttr(provider.description)}"
                    >
                      <div class="style-title-row">
                        <span class="style-title">${escHtml(provider.name)}</span>
                        <span class="nmm-status-pill ${provider.badgeClass}">${escHtml(provider.badge)}</span>
                      </div>
                      <div class="style-desc">${escHtml(provider.description)}</div>
                    </button>
                  `
                  ).join('')}
                </div>
                <div class="provider-key-status ${providerStatus.statusClass}">
                  ${escHtml(providerStatus.message)}
                  ${
                    providerStatus.showSettingsLink
                      ? `<button type="button" class="btn-link" id="btn-open-settings-byok">${isEs ? 'Abrir Ajustes (Ctrl+,)' : 'Open Settings (Ctrl+,)'}</button>`
                      : ''
                  }
                </div>
              </div>

              <!-- Error Banner -->
              ${
                host.generationError
                  ? `
                <div class="ai-error-banner">
                  <span class="error-icon">${ICONS.alert}</span>
                  <div class="error-msg">${escHtml(host.generationError)}</div>
                </div>
              `
                  : ''
              }
            </div>`;
}
