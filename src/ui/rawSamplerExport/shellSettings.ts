// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: cabecera y ajustes
// ─────────────────────────────────────────────────────────

import { escAttr } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { ALL_EXPORTABLE_SAMPLER_FORMATS } from './formats.ts';
import type { RawSamplerExportState } from './state.ts';

interface RawSamplerSettingsProps {
  state: RawSamplerExportState;
  selectedCount: number;
  isEs: boolean;
}

export function renderRawSamplerHeader(isEs: boolean): string {
  const formatCount = ALL_EXPORTABLE_SAMPLER_FORMATS.length;
  return `
        <div class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="modal-icon">${ICONS.database}</span>
            <div>
              <h2>${isEs ? 'Exportador Universal Multi-Formato de Samplers' : 'Universal Raw Multi-Format Sampler Exporter'}</h2>
              <p class="nmm-header-sub">${isEs ? `1. Identidad del Banco · 2. Configuración de Audio · 3. Selección Simple o Multi-Formato (${formatCount} formatos)` : `1. Bank Identity · 2. Audio Configuration · 3. Single or Multi-Format Selection (${formatCount} formats)`}</p>
            </div>
          </div>
          <button type="button" class="btn btn-close-modal" id="btn-close-sampler-modal" title="${isEs ? 'Cerrar (Esc)' : 'Close (Esc)'}" aria-label="${isEs ? 'Cerrar' : 'Close'}">${ICONS.close}</button>
        </div>`;
}

export function renderRawSamplerSettings(props: RawSamplerSettingsProps): string {
  const { state, selectedCount, isEs } = props;
  const formatCount = ALL_EXPORTABLE_SAMPLER_FORMATS.length;
  return `
            <!-- 1. NOMBRE Y METADATOS (PRIMERO) -->
            <div class="raw-card">
              <span class="raw-card-title">${isEs ? '1. Nombre del Instrumento y Metadatos' : '1. Instrument Name &amp; Metadata'}</span>
              <div class="form-group">
                <label for="input-bank-name">${isEs ? 'Nombre del Banco / Preset:' : 'Bank / Preset Name:'}</label>
                <input id="input-bank-name" type="text" class="form-control" value="${escAttr(state.bankName)}" />
              </div>
              <div class="raw-meta-grid">
                <div class="form-group">
                  <label for="input-author">${isEs ? 'Autor:' : 'Author:'}</label>
                  <input id="input-author" type="text" class="form-control" value="${state.author.replace(/"/g, '&quot;')}" />
                </div>
                <div class="form-group">
                  <label for="input-license">${isEs ? 'Licencia:' : 'License:'}</label>
                  <input id="input-license" type="text" class="form-control" value="${escAttr(state.license)}" />
                </div>
              </div>
            </div>

            <!-- 2. CONFIGURACIÓN DE AUDIO Y EMPAQUETADO (SEGUNDO) -->
            <div class="raw-card">
              <span class="raw-card-title">${isEs ? '2. Configuración de Audio y Empaquetado' : '2. Audio &amp; Packaging Configuration'}</span>
              <div class="form-group">
                <label for="sel-audio-resolution">${isEs ? 'Resolución de Bits:' : 'Bit Resolution:'}</label>
                <select id="sel-audio-resolution" class="form-control">
                  <option value="original" ${state.resolution === 'original' ? 'selected' : ''}>${isEs ? 'Conservar Original (Source Bit Depth)' : 'Keep Original (Source Bit Depth)'}</option>
                  <option value="pcm16" ${state.resolution === 'pcm16' ? 'selected' : ''}>${isEs ? '16-bit PCM (Compatibilidad Universal / SF2)' : '16-bit PCM (Universal Compatibility / SF2)'}</option>
                  <option value="pcm24" ${state.resolution === 'pcm24' ? 'selected' : ''}>${isEs ? '24-bit PCM (Alta Definición Master)' : '24-bit PCM (High-Definition Master)'}</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sel-audio-samplerate">${isEs ? 'Frecuencia de Muestreo:' : 'Sample Rate:'}</label>
                <select id="sel-audio-samplerate" class="form-control">
                  <option value="original" ${state.sampleRate === 'original' ? 'selected' : ''}>${isEs ? 'Conservar Original (Source Rate)' : 'Keep Original (Source Rate)'}</option>
                  <option value="44100" ${state.sampleRate === 44100 ? 'selected' : ''}>44.100 Hz (CD Audio Standard)</option>
                  <option value="48000" ${state.sampleRate === 48000 ? 'selected' : ''}>48.000 Hz (Broadcast / Pro Studio)</option>
                  <option value="96000" ${state.sampleRate === 96000 ? 'selected' : ''}>96.000 Hz (Master Wave High-Res)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sel-audio-norm">${isEs ? 'Normalización de Pico:' : 'Peak Normalization:'}</label>
                <select id="sel-audio-norm" class="form-control">
                  <option value="none" ${state.normalization === 'none' ? 'selected' : ''}>${isEs ? 'Sin Normalizar (Preservar Dinámica Original)' : 'No Normalization (Preserve Original Dynamics)'}</option>
                  <option value="0db" ${state.normalization === '0db' ? 'selected' : ''}>${isEs ? 'Normalizar a 0 dBFS Peak' : 'Normalize to 0 dBFS Peak'}</option>
                  <option value="minus_0_3db" ${state.normalization === 'minus_0_3db' ? 'selected' : ''}>${isEs ? 'Normalizar a -0.3 dBFS True-Peak' : 'Normalize to -0.3 dBFS True-Peak'}</option>
                </select>
              </div>
              <div class="form-group">
                <label for="sel-audio-layout">${isEs ? 'Estructura de Empaquetado:' : 'Packaging Layout:'}</label>
                <select id="sel-audio-layout" class="form-control">
                  <option value="folder_samples" ${state.layout === 'folder_samples' ? 'selected' : ''}>${isEs ? 'Carpeta Samples/ + Definición (.zip)' : 'Samples/ Folder + Definition (.zip)'}</option>
                  <option value="monolithic" ${state.layout === 'monolithic' ? 'selected' : ''}>${isEs ? 'Monolítico (Directo en formato destino)' : 'Monolithic (Direct target format)'}</option>
                </select>
              </div>
            </div>

            <!-- 3. FORMATOS DE SAMPLER DESTINO (AL FINAL, CON SELECCIÓN MÚLTIPLE) -->
            <div class="form-group">
              <div class="u-flex-between" style="margin-bottom: 6px; gap: 8px; flex-wrap: wrap;">
                <label style="margin: 0;">${isEs ? `3. Formatos de Sampler Destino (${selectedCount} seleccionado${selectedCount === 1 ? '' : 's'})` : `3. Target Sampler Formats (${selectedCount} selected)`}</label>
                <div class="u-flex-row u-gap-1">
                  <button type="button" class="btn btn-xs btn-ghost" id="btn-raw-select-all" title="${isEs ? 'Marcar todos los formatos para exportación simultánea' : 'Check all formats for simultaneous export'}">${isEs ? `Todos (${formatCount})` : `All (${formatCount})`}</button>
                  <button type="button" class="btn btn-xs btn-ghost" id="btn-raw-select-single" title="${isEs ? 'Dejar seleccionado únicamente el formato inspeccionado' : 'Select only the currently inspected format'}">${isEs ? 'Solo activo' : 'Active only'}</button>
                </div>
              </div>
              <div class="raw-format-list" style="max-height: 260px; overflow-y: auto; padding-right: 4px;">
                ${ALL_EXPORTABLE_SAMPLER_FORMATS.map((f) => {
                  const isChecked = state.selectedFormats.has(f.id);
                  const isActive = state.currentFormat === f.id;
                  return `
                  <div class="raw-format-btn ${isActive ? 'is-active' : ''}" data-format="${f.id}" role="button" tabindex="0">
                    <span class="u-flex-row u-gap-2" style="align-items: center;">
                      <input type="checkbox" class="raw-format-check" data-check-format="${f.id}" ${isChecked ? 'checked' : ''} aria-label="${isEs ? `Incluir ${f.label} en exportación múltiple` : `Include ${f.label} in multi-export`}" />
                      <span>${f.label}</span>
                    </span>
                    <span class="raw-format-badge">${f.badge}</span>
                  </div>
                `;
                }).join('')}
              </div>
            </div>`;
}
