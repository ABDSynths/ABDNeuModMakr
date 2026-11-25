import { tApp } from '../../core/i18n';
import { ICONS } from '../icons';
import { escAttr, escHtml } from '../escape';
import type { ProcessPanelState } from './types';
import type { ProcessViewData } from './viewData';

/** Bloque 1 del HUD: identidad del modelo + motor y parameter set. */
export function renderHudIdentityEngine(state: ProcessPanelState, view: ProcessViewData): string {
  return `
          <!-- Block 1: Model Identity + Engine/ParamSet -->
          <div class="hud-dense-pair">
            <div class="hud-card" id="hud-card-model" data-ai-target="process-model-name" title="${escAttr(tApp('processPanel.railIdentityTitle'))}">
              <div class="hud-card-header">
                <span class="hud-card-label">${ICONS.settings} ${escHtml(tApp('processPanel.cardIdentityTitle'))}</span>
                <button type="button" class="btn-hud-link" id="btn-hud-edit-identity">${view.editLabel}</button>
              </div>
              <div class="hud-card-body">
                <div class="hud-model-main">
                  <span class="hud-slot-pill">#${String(state.currentConfig.modelNumber).padStart(3, '0')}</span>
                  <strong class="hud-model-name">${escHtml(view.activeName)}</strong>
                </div>
                <div class="hud-mode-row">
                  <span class="panel-badge ${view.isExt ? 'badge-ai-on' : 'badge-muted'}" data-ai-target="process-working-mode">
                    ${view.isExt ? (view.es ? 'EXTENDED 2D' : 'EXTENDED 2D') : (view.es ? 'CLASSIC 1:1' : 'CLASSIC 1:1')}
                  </span>
                </div>
              </div>
            </div>

            <div class="hud-card" id="hud-card-engine" data-ai-target="process-param-set" title="${escAttr(tApp('processPanel.railEngineTitle'))}">
              <div class="hud-card-header">
                <span class="hud-card-label">${ICONS.cpu} ${escHtml(tApp('processPanel.cardEngineTitle'))}</span>
                <button type="button" class="btn-hud-link" id="btn-hud-edit-engine">${view.editLabel}</button>
              </div>
              <div class="hud-card-body">
                <div class="hud-specs-row">
                  <div class="hud-spec-pill">
                    <span class="spec-k">${view.es ? 'Fmt:' : 'Fmt:'}</span>
                    <strong class="spec-v">${(state.currentConfig.targetFormat ?? 'dual').toUpperCase()}</strong>
                  </div>
                  <div class="hud-spec-pill" data-ai-target="process-dsp-algo">
                    <strong class="spec-v">${state.currentConfig.dspAlgorithm === 'enhanced' ? 'Neural' : (view.es ? 'Clásico' : 'Legacy')}</strong>
                  </div>
                  <div class="hud-spec-pill" data-ai-target="process-complexity">
                    <strong class="spec-v">L${state.currentConfig.complexity} (${view.recDepth}m)</strong>
                  </div>
                </div>
                <div class="hud-param-set-row">
                  <span class="param-badge">Set #${view.activeSet.id}</span>
                  <span class="hud-param-set-title">${escHtml(view.activeSet.name)}</span>
                </div>
              </div>
            </div>
          </div>`;
}
