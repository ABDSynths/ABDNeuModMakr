import type { RecorderContext, SessionTake } from '../types.ts';
import type { NoiseProfile } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { MUSICIAN_TERMS } from '../../preflightGateView.ts';
import { ICONS } from '../../icons.ts';
import { escHtml } from '../../escape.ts';

/** Datos ya derivados que necesita la vista del inspector (fuera del template). */
export interface InspectorView {
  st: SessionTake | null;
  es: boolean;
  np: NoiseProfile | undefined;
  hasSelection: boolean;
  liveWindowControlsHtml: string;
  selText: string;
  npSummary: string;
  recBweTooltip: string;
}

export function renderInspectorHtml(ctx: RecorderContext, view: InspectorView): string {
  const { st, es, np, hasSelection, liveWindowControlsHtml, selText, npSummary, recBweTooltip } = view;
  return `
      <div class="nmm-recorder-inspector-card">
        <div class="nmm-audio-viewport-panel">
          <div class="nmm-recorder-inspector-head">
            <span class="nmm-recorder-inspector-title">${ICONS.wave} ${
              st
                ? `${escHtml(st.name)} • ${(st.take.sampleRate / 1000).toFixed(1)} kHz • ${st.take.durationSec.toFixed(2)}s`
                : es
                  ? 'FORMA DE ONDA EN VIVO Y INSPECTOR DE HUELLA DE RUIDO'
                  : 'LIVE SCROLLING WAVEFORM &amp; NOISE PRINT INSPECTOR'
            }</span>
            <div class="nmm-recorder-dsp-right">
              ${liveWindowControlsHtml}
              <span class="val-pill font-mono" id="rec-sel-readout">${escHtml(selText)}</span>
            </div>
          </div>

          <div class="nmm-audio-canvas-wrap">
            <canvas id="rec-wave-canvas" class="nmm-recorder-wave-canvas" width="960" height="160"></canvas>
          </div>

          <div class="nmm-audio-canvas-legend">
            ${
              st
                ? `
              <span>${es ? 'Arrastrar en onda = Seleccionar región <strong>Noise Print</strong> (Violeta)' : 'Drag on waveform = Select <strong>Noise Print</strong> region (Violet)'}</span>
              <span>• ${es ? 'Línea verde = <strong>NoteOn</strong>' : 'Green line = <strong>NoteOn</strong>'}</span>
              <span>• ${es ? 'Línea ámbar = <strong>NoteOff</strong>' : 'Amber line = <strong>NoteOff</strong>'}</span>
              <span>• ${es ? 'Línea cian = <strong>TailEnd / Corte</strong>' : 'Cyan line = <strong>TailEnd / Cut</strong>'}</span>
            `
                : `
              <span>${es ? `Grabación en vivo = Desplazamiento horizontal a zoom constante de <strong>${ctx.state.liveWindowSec}s</strong>` : `Live Recording = Scrolls horizontally at constant <strong>${ctx.state.liveWindowSec}s</strong> zoom (never squashes)`}</span>
              <span>• ${es ? 'Verde = <strong>NoteOn</strong>' : 'Green = <strong>NoteOn</strong>'}</span>
              <span>• ${es ? 'Ámbar = <strong>NoteOff</strong> (Inicio Release)' : 'Amber = <strong>NoteOff</strong> (Release start)'}</span>
              <span>• ${es ? 'Cian = <strong>TailEnd</strong> / Loop' : 'Cyan = <strong>TailEnd</strong> / Loop'}</span>
            `
            }
          </div>
        </div>

        <div class="nmm-audio-controls-card">
          <div class="nmm-recorder-params-grid">
            <div class="form-group">
              <div class="label-with-val">
                <label>${escHtml(MUSICIAN_TERMS.noisePrint)}</label>
                <span class="val-pill">${np ? (es ? 'ACTIVA' : 'ACTIVE') : ctx.state.autoDetectNoiseOnFinish ? 'AUTO' : (es ? 'NINGUNA' : 'NONE')}</span>
              </div>
              <div class="nmm-recorder-noise-readout-box" id="rec-noise-readout" title="${escHtml(npSummary)}">
                ${escHtml(npSummary)}
              </div>
            </div>

            <div class="form-group">
              <div class="label-with-val">
                <label for="sel-rec-denoise-mode">${es ? 'MODO DE MOTOR DENOISE' : 'DENOISE ENGINE MODE'}</label>
                <span class="val-pill font-mono">${
                  ctx.state.denoiseMode === 'algorithmic'
                    ? es ? 'ALGORÍTMICO' : 'ALGORITHMIC'
                    : ctx.state.denoiseMode === 'noise_print'
                      ? es ? 'HUELLA DE RUIDO' : 'NOISE PRINT'
                      : es ? 'IA NEURAL' : 'NEURAL AI'
                }</span>
              </div>
              <select id="sel-rec-denoise-mode" class="form-control form-control-sm" title="${es ? 'Selecciona el motor de reducción de ruido: Algorítmico (puerta espectral automática + notch 50/60Hz), Basado en Huella de Ruido (sustracción de perfil capturado) o con IA' : 'Select noise reduction engine: Algorithmic (auto spectral gate + 50/60Hz notch), Noise Print-based (captured profile subtraction) or AI'}">
                <option value="algorithmic" ${ctx.state.denoiseMode === 'algorithmic' ? 'selected' : ''}>${es ? 'Denoise Algorítmico (Puerta Espectral + Hum 50/60Hz)' : 'Algorithmic Denoise (Spectral Gate + 50/60Hz Hum)'}</option>
                <option value="noise_print" ${ctx.state.denoiseMode === 'noise_print' ? 'selected' : ''}>${es ? 'Denoise por Huella de Ruido (Sustracción Espectral)' : 'Noise Print Denoise (Spectral Subtraction)'}</option>
                <option value="ai" ${ctx.state.denoiseMode === 'ai' ? 'selected' : ''}>${es ? 'Denoise con IA (Companion Bridge + Supresión de Huella)' : 'AI Denoise (Companion Bridge + Print Suppression)'}</option>
              </select>
            </div>

            <div class="form-group">
              <div class="label-with-val">
                <label for="inp-rec-denoise-db">${es ? 'REDUCCIÓN DENOISE (dB)' : 'DENOISE REDUCTION (dB)'}</label>
                <span class="val-pill font-mono" id="lbl-rec-denoise-db">${ctx.state.denoiseReductionDb} dB</span>
              </div>
              <input type="number" id="inp-rec-denoise-db" class="form-control form-control-sm font-mono" value="${ctx.state.denoiseReductionDb}" min="3" max="36" step="1" />
            </div>
          </div>

          <div class="nmm-recorder-dsp-toolbar">
            <div class="nmm-recorder-dsp-left">
              <label class="batch-check" title="${es ? 'Normalizar automáticamente a -1.0 dBFS + filtro DC Block al finalizar cada grabación' : 'Automatically normalize to -1.0 dBFS + DC Block filter when each recording finishes'}">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="rec-chk-auto-norm" ${ctx.state.autoNormalizeOnFinish ? 'checked' : ''} />
                <span>${es ? 'Normalizar al grabar (-1 dBFS)' : 'Normalize on record (-1 dBFS)'}</span>
              </label>
              <label class="batch-check" title="${es ? 'Detectar y capturar automáticamente la huella de ruido del suelo estacionario al finalizar cada grabación' : 'Automatically detect and capture stationary noise floor print when each recording finishes'}">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="rec-chk-auto-noise" ${ctx.state.autoDetectNoiseOnFinish ? 'checked' : ''} />
                <span>${es ? 'Detectar Ruido (Auto)' : 'Detect Noise (Auto)'}</span>
              </label>

              <button type="button" class="btn btn-sm btn-outline" id="btn-rec-capture-noise" ${!st ? 'disabled' : ''} title="${es ? 'Detectar suelo de ruido automáticamente o capturar la zona seleccionada en la onda' : 'Auto-detect noise floor or capture selected region on waveform'}">
                ${ICONS.search} ${es ? 'Detectar Ruido / Huella' : 'Detect Noise / Print'}
              </button>
              <button type="button" class="btn btn-sm btn-outline" id="btn-rec-algo-denoise" ${!st ? 'disabled' : ''} title="${es ? 'Denoise Algorítmico: puerta espectral automática sobre el suelo estacionario + filtro DC + notch 50/60 Hz' : 'Algorithmic Denoise: auto spectral gate on stationary floor + DC filter + 50/60 Hz notch'}">
                ${ICONS.sliders} ${es ? 'Denoise Algorítmico' : 'Algorithmic Denoise'}
              </button>
              <button type="button" class="btn btn-sm btn-outline" id="btn-rec-dsp-denoise" ${!st ? 'disabled' : ''} title="${es ? 'Denoise basado en Huella de Ruido: sustracción espectral de 16 bandas usando la huella capturada + notch 50/60 Hz' : 'Noise Print Denoise: 16-band spectral subtraction using captured print + 50/60 Hz notch'}">
                ${ICONS.wave} ${es ? 'Denoise (Huella)' : 'Denoise (Print)'}
              </button>
              <button type="button" class="btn btn-sm btn-ai-accent" id="btn-rec-ai-enhance" ${!st ? 'disabled' : ''} title="${escHtml(recBweTooltip)}">
                ${ICONS.sparkle} ${es ? 'Denoise IA' : 'AI Denoise'}
              </button>
              <button type="button" class="btn btn-sm btn-outline" id="btn-rec-normalize" ${!st ? 'disabled' : ''} title="${es ? 'Aplicar filtro DC Block y Normalización de Pico a -1.0 dBFS sobre la toma seleccionada' : 'Apply DC Block filter and Peak Normalization to -1.0 dBFS on selected take'}">
                ${ICONS.zap} ${es ? 'Normalizar (-1 dBFS + DC)' : 'Normalize (-1 dBFS + DC)'}
              </button>
            </div>

            <div class="nmm-recorder-dsp-right">
              <button type="button" class="btn btn-sm btn-outline" id="btn-rec-undo-take" ${!st || st.history.length === 0 ? 'disabled' : ''} title="${es ? 'Deshacer última edición en esta toma' : 'Undo last edit on this take'}">
                ${ICONS.undo} ${es ? 'Deshacer' : 'Undo'} (${st ? st.history.length : 0})
              </button>
              <button type="button" class="btn btn-sm btn-accent" id="btn-rec-play-sel" ${!st ? 'disabled' : ''} title="${es ? 'Escuchar región seleccionada (o toma completa)' : 'Audition selected region (or full take)'}">
                ${ICONS.play} ${hasSelection ? (es ? 'Oír Selección' : 'Play Selection') : (es ? 'Oír Toma' : 'Play Take')}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
}
