// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: preflight view
// ─────────────────────────────────────────────────────────

import type { WorkingMode } from '../../../core/types.ts';
import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import type { ImportPreflightReport } from '../../../core/import/importPreflight.ts';
import { escHtml } from '../../escape.ts';
import { renderCommonPreflightGate } from '../../preflightGateView.ts';
import type { CommonPreflightGateModel } from '../../preflightGateView.ts';
import type { ImportModalHost } from './types.ts';

export function renderPreflightView(
  host: ImportModalHost,
  report: ImportPreflightReport,
  preset: ParsedSamplerPreset,
  currentMode: WorkingMode,
  gateModel: CommonPreflightGateModel,
  isEs: boolean
): string {
  const switchExtChecked = host.optSwitchToExtended || currentMode === 'extended';
  return `
      <div class="uimport-preflight-layout">
        <!-- Preset Header Summary Card -->
        <div class="uimport-summary-card">
          <div class="uimport-summary-meta">
            <span class="nmm-status-pill is-accent">${escHtml(report.formatLabel)}</span>
            <h3 class="uimport-preset-title">${escHtml(report.presetName)}</h3>
            <span class="uimport-model-slug">${isEs ? 'Modelo Destino:' : 'Target Model:'} <code>${escHtml(preset.modelName)}</code></span>
          </div>
          <div class="nmm-metric-strip">
            <div class="nmm-metric-card">
              <span class="nmm-metric-val is-mono">${report.totalRegions}</span>
              <span class="nmm-metric-lbl">${isEs ? 'Zonas' : 'Zones'}</span>
            </div>
            <div class="nmm-metric-card">
              <span class="nmm-metric-val is-mono">${report.keyRange.minKey}–${report.keyRange.maxKey}</span>
              <span class="nmm-metric-lbl">${isEs ? 'Rango Teclas' : 'Key Range'}</span>
            </div>
            <div class="nmm-metric-card">
              <span class="nmm-metric-val is-mono">${report.maxVelocityLayers}</span>
              <span class="nmm-metric-lbl">${isEs ? 'Capas Vel.' : 'Vel Layers'}</span>
            </div>
            <div class="nmm-metric-card">
              <span class="nmm-metric-val is-mono">${report.totalAudioFiles}</span>
              <span class="nmm-metric-lbl">${isEs ? 'Muestras' : 'Samples'}</span>
            </div>
            <div class="nmm-metric-card">
              <span class="nmm-metric-val is-mono">Set #${preset.suggestedParameterSet}</span>
              <span class="nmm-metric-lbl">${escHtml(preset.detectedCategory)}</span>
            </div>
          </div>
        </div>

        <!-- Unified Common Preflight Gate (Fase 35.3) -->
        ${renderCommonPreflightGate(gateModel)}

        <!-- Interactive Adaptation Options -->
        <div class="uimport-options-card">
          <h4 class="section-title">${isEs ? 'Ajustes de adaptación al importar' : 'Import adaptation settings'}</h4>
          <div class="uimport-checkbox-list">
            <label class="uimport-checkbox-row">
              <input type="checkbox" id="chk-auto-extend" ${host.optAutoExtend ? 'checked' : ''} />
              <div class="chk-label">
                <strong>${isEs ? 'Extender automáticamente las zonas extremas hasta MIDI 0 y 127' : 'Automatically extend outer zones to MIDI 0 and 127'}</strong>
                <span>${isEs ? 'Estira los límites de la zona más grave y más aguda para cubrir todo el teclado sin huecos en la resíntesis.' : 'Stretches lowest and highest zone boundaries to cover the full keyboard without gaps during resynthesis.'}</span>
              </div>
            </label>

            <label class="uimport-checkbox-row">
              <input type="checkbox" id="chk-adapt-vel" ${host.optAdaptVelocity ? 'checked' : ''} />
              <div class="chk-label">
                <strong>${isEs ? 'Proyectar capas de velocidad al modelo Classic de 2 capas (Low 1..63, High 64..127)' : 'Project velocity layers to 2-layer Classic model (Low 1..63, High 64..127)'}</strong>
                <span>${isEs ? 'Pliega instrumentos multicapa en las muestras más suave y más fuerte con compensación automática de ganancia.' : 'Folds multi-layer instruments into softest and loudest samples with automatic gain compensation.'}</span>
              </div>
            </label>

            <label class="uimport-checkbox-row">
              <input type="checkbox" id="chk-switch-ext" ${switchExtChecked ? 'checked' : ''} />
              <div class="chk-label">
                <strong>${isEs ? `Cambiar la sesión a Modo Extended (Conservar las ${report.maxVelocityLayers} capas de velocidad)` : `Switch session to Extended Mode (Preserve all ${report.maxVelocityLayers} velocity layers)`}</strong>
                <span>${isEs ? 'Activa regiones 2D ilimitadas, articulación completa y metadatos extendidos de Cápsula del Tiempo.' : 'Enables unlimited 2D regions, full articulation, and extended Time Capsule metadata.'}</span>
              </div>
            </label>
          </div>
        </div>
      </div>
    `;
}
