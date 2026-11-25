import type { CoreTakeDspBoundary } from '../../../core/CoreService.ts';
import {
  validateManualVelocities,
  type AutoSamplerConfig,
} from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { escHtml } from '../../escape.ts';

function renderManualVelocityEditorHtml(
  cfg: AutoSamplerConfig,
  invalidVelIndices: Set<number>,
  velValidation: ReturnType<typeof validateManualVelocities>,
  es: boolean
): string {
  if (cfg.velocityCurve !== 'manual_table') return '';

  const slotsHtml = cfg.manualVelocities
    .map((vel, idx) => {
      const isBad = invalidVelIndices.has(idx);
      return `
        <div class="nmm-manual-vel-chip${isBad ? ' is-invalid' : ''}">
          <span class="nmm-manual-vel-tag">L${idx + 1}</span>
          <input
            type="number"
            class="nmm-manual-vel-input${isBad ? ' is-invalid' : ''}"
            data-manual-vel-idx="${idx}"
            min="1"
            max="127"
            value="${vel}"
            title="${es ? `Velocidad MIDI para la capa L${idx + 1} (1..127, sin duplicados)` : `MIDI velocity for layer L${idx + 1} (1..127, no duplicates)`}"
          />
          <button
            type="button"
            class="nmm-manual-vel-remove"
            data-remove-vel-idx="${idx}"
            ${cfg.manualVelocities.length <= 1 ? 'disabled' : ''}
            title="${es ? `Eliminar capa L${idx + 1}` : `Remove layer L${idx + 1}`}"
          >&times;</button>
        </div>
      `;
    })
    .join('');

  const addBtn =
    cfg.manualVelocities.length < 8
      ? `<button type="button" class="btn btn-xs btn-outline" id="btn-as-add-vel-layer" title="${es ? 'Añadir una nueva capa de velocidad (máx. 8)' : 'Add a new velocity layer (max 8)'}">
          + ${es ? 'Añadir capa' : 'Add layer'}
        </button>`
      : '';

  const errorBanner =
    !velValidation.valid && velValidation.errorMessage
      ? `<div class="nmm-vel-error-banner" role="alert">
          <span>${escHtml(velValidation.errorMessage)}</span>
          <button type="button" class="btn btn-xs btn-accent" id="btn-as-autofix-vels" title="${es ? 'Corregir rango 1..127, eliminar duplicados y ordenar de menor a mayor' : 'Fix 1..127 range, remove duplicates, and sort ascending'}">
            ${es ? 'Corregir y ordenar' : 'Fix &amp; sort'}
          </button>
        </div>`
      : '';

  return `
    <div class="nmm-manual-vel-editor">
      <div class="nmm-manual-vel-slots">
        ${slotsHtml}
        ${addBtn}
      </div>
      ${errorBanner}
    </div>
  `;
}

export function renderVelocityFieldsHtml(
  cfg: AutoSamplerConfig,
  es: boolean,
  dsp: CoreTakeDspBoundary
): string {
  const velValidation = validateManualVelocities(cfg.manualVelocities);
  const invalidVelIndices = new Set<number>([
    ...velValidation.duplicateIndices,
    ...velValidation.outOfRangeIndices,
  ]);
  const displayLayers = dsp.computeVelocityLayers({
    layerCount: cfg.velocityLayers,
    curve: cfg.velocityCurve,
    manualVelocities:
      cfg.velocityCurve === 'manual_table'
        ? velValidation.valid
          ? cfg.manualVelocities
          : velValidation.sanitizedVelocities
        : undefined,
  });

  const curveSummaryPill =
    cfg.velocityLayers === 1 && cfg.velocityCurve !== 'manual_table'
      ? es
        ? '1L · Capa Única (v127)'
        : '1L · Single Layer (v127)'
      : `${cfg.velocityLayers}L · ${cfg.velocityCurve}`;

  const velLayersAttr =
    cfg.velocityCurve === 'classic_neuron_2layer'
      ? `disabled title="${es ? 'Clásica Neuron fija siempre 2 capas (60 / 120)' : 'Classic Neuron always fixes 2 layers (60 / 120)'}"`
      : cfg.velocityCurve === 'manual_table'
        ? `disabled title="${es ? 'En Tabla Manual las capas se añaden o quitan con los botones de cada capa a la derecha' : 'In Manual Table layers are added or removed with the layer buttons on the right'}"`
        : `title="${es ? 'Número de capas de velocidad (1..8)' : 'Number of velocity layers (1..8)'}"`;

  const barsHtml = displayLayers
    .map((layer, idx) => {
      const span = Math.max(1, layer.highVel - layer.lowVel + 1);
      const heightPct = Math.max(14, Math.round((layer.velocity / 127) * 100));
      const isBad = cfg.velocityCurve === 'manual_table' && invalidVelIndices.has(idx);
      return `
        <div class="nmm-vel-bar-col${isBad ? ' is-invalid' : ''}" style="flex: ${span} 1 0%;">
          <span class="nmm-vel-bar-val">L${idx + 1} · v${layer.velocity}</span>
          <div class="nmm-vel-bar-track">
            <div class="nmm-vel-bar-fill" style="height: ${heightPct}%;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const rangesHtml = displayLayers
    .map((layer) => {
      const span = Math.max(1, layer.highVel - layer.lowVel + 1);
      return `<span class="nmm-vel-range-lbl" style="flex: ${span} 1 0%;">[vel ${layer.lowVel}..${layer.highVel}]</span>`;
    })
    .join('');

  return `
    <div class="form-group">
      <div class="label-with-val">
        <label for="as-vel-curve">
          ${es ? 'CAPAS Y CURVA DE VELOCIDAD' : 'VELOCITY LAYERS &amp; CURVE'}
          ${cfg.velocityCurve === 'classic_neuron_2layer' ? `<span class="cond-reason-badge is-classic-only">${es ? 'FIJA 2 CAPAS' : 'FIXED 2 LAYERS'}</span>` : cfg.velocityCurve === 'manual_table' ? `<span class="cond-reason-badge">${es ? 'TABLA MANUAL' : 'MANUAL TABLE'}</span>` : ''}
        </label>
        <span class="val-pill font-mono">${escHtml(curveSummaryPill)}</span>
      </div>
      <div class="cfg-inline-row">
        <input type="number" id="as-vel-layers" class="form-control form-control-sm font-mono cfg-ordinal-input" min="1" max="8" value="${cfg.velocityLayers}" ${velLayersAttr} />
        <select id="as-vel-curve" class="form-control form-control-sm cfg-flex-1">
          ${
            cfg.velocityLayers === 1 && cfg.velocityCurve !== 'manual_table'
              ? `<option value="linear" selected>${es ? 'Capa Única (v127 · rango 1..127)' : 'Single Layer (v127 · range 1..127)'}</option>`
              : `<option value="linear" ${cfg.velocityCurve === 'linear' ? 'selected' : ''}>${es ? 'Lineal (Equidistante)' : 'Linear (Equidistant)'}</option>`
          }
          <option value="high_precision" ${cfg.velocityCurve === 'high_precision' && cfg.velocityLayers > 1 ? 'selected' : ''} ${cfg.velocityLayers <= 1 ? 'disabled' : ''}>${es ? 'Logarítmica / Exponencial (+ precisión en altos 85..127)' : 'Logarithmic / Exponential (+ precision in highs 85..127)'}</option>
          <option value="low_precision" ${cfg.velocityCurve === 'low_precision' && cfg.velocityLayers > 1 ? 'selected' : ''} ${cfg.velocityLayers <= 1 ? 'disabled' : ''}>${es ? 'Comprimida (+ precisión en bajos 1..65)' : 'Compressed (+ precision in lows 1..65)'}</option>
          <option value="classic_neuron_2layer" ${cfg.velocityCurve === 'classic_neuron_2layer' ? 'selected' : ''}>${es ? 'Clásica Neuron (Fija 2 capas: 60 / 120)' : 'Classic Neuron (Fixed 2 layers: 60 / 120)'}</option>
          <option value="manual_table" ${cfg.velocityCurve === 'manual_table' ? 'selected' : ''}>${es ? 'Tabla Manual por Capas (1..127)' : 'Manual Layer Table (1..127)'}</option>
        </select>
      </div>
    </div>

    <div class="form-group nmm-as-vel-viz-group">
      <div class="label-with-val">
        <label>${es ? 'MAPA DE DISTRIBUCIÓN DE VELOCIDAD (1..127)' : 'VELOCITY DISTRIBUTION MAP (1..127)'}</label>
        <span class="val-pill font-mono">${displayLayers.map((l) => `v${l.velocity}`).join(' / ')}</span>
      </div>
      <div class="nmm-vel-curve-viz" title="${es ? 'Representación gráfica de las capas de velocidad MIDI (altura = velocidad 1..127, ancho = rango [lowVel..highVel])' : 'Graphical representation of MIDI velocity layers (height = velocity 1..127, width = range [lowVel..highVel])'}">
        <div class="nmm-vel-curve-bars">${barsHtml}</div>
        <div class="nmm-vel-curve-ranges">${rangesHtml}</div>
        ${renderManualVelocityEditorHtml(cfg, invalidVelIndices, velValidation, es)}
      </div>
    </div>
  `;
}
