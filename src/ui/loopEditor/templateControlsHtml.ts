import type { AutoLoopAlgorithm, ZoneLoopEditorData } from '../../core/types.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { MUSICIAN_TERMS } from '../preflightGateView.ts';

export function renderLoopControlsCardHtml(
  d: ZoneLoopEditorData | null,
  snapZeroCrossing: boolean,
  selectedAlgo: AutoLoopAlgorithm,
  isPlaying: boolean,
  es: boolean
): string {
  const isNoLoop = d?.loopMode === 'no_loop';
  const badgeNoLoop = isNoLoop ? '<span class="cond-reason-badge">ONE-SHOT</span>' : '';
  const disabledPtsAttr = isNoLoop
    ? `disabled title="${es ? 'Selecciona un modo de bucle activo para editar puntos de bucle' : 'Select an active Loop Mode to edit loop points'}"`
    : '';

  return `
    <div class="nmm-audio-controls-card">
      <div class="loop-controls-grid">
        <div class="form-group">
          <label for="sel-loop-modal-mode">${es ? 'MODO DE BUCLE' : 'LOOP MODE'}</label>
          <select id="sel-loop-modal-mode" class="form-control">
            <option value="no_loop" ${isNoLoop ? 'selected' : ''}>${es ? 'One-Shot (Sin bucle)' : 'One-Shot (No Loop)'}</option>
            <option value="loop_continuous" ${d?.loopMode === 'loop_continuous' ? 'selected' : ''}>${es ? 'Bucle Continuo Adelante' : 'Continuous Forward Loop'}</option>
            <option value="ping_pong" ${d?.loopMode === 'ping_pong' ? 'selected' : ''}>${es ? 'Ping-Pong (⇄ Alterno)' : 'Ping-Pong (⇄ Alternate)'}</option>
            <option value="loop_sustain" ${d?.loopMode === 'loop_sustain' ? 'selected' : ''}>${es ? 'Bucle de Sostenido' : 'Sustain Loop'}</option>
          </select>
        </div>

        <div class="form-group ${isNoLoop ? 'is-conditioned-disabled' : ''}">
          <div class="label-with-val">
            <label for="inp-loop-modal-start">
              ${es ? 'INICIO DE BUCLE (FRAMES)' : 'LOOP START (FRAMES)'}
              ${badgeNoLoop}
            </label>
            <span class="val-pill" id="lbl-loop-start-sec">${((d?.loopStart ?? 0) / (d?.sampleRate ?? 44100)).toFixed(3)}s</span>
          </div>
          <input type="number" id="inp-loop-modal-start" class="form-control font-mono" min="0" max="${Math.max(0, (d?.totalFrames ?? 1) - 2)}" value="${d?.loopStart ?? 0}" ${disabledPtsAttr} />
        </div>

        <div class="form-group ${isNoLoop ? 'is-conditioned-disabled' : ''}">
          <div class="label-with-val">
            <label for="inp-loop-modal-end">
              ${es ? 'FIN DE BUCLE (FRAMES)' : 'LOOP END (FRAMES)'}
              ${badgeNoLoop}
            </label>
            <span class="val-pill" id="lbl-loop-end-sec">${((d?.loopEnd ?? 0) / (d?.sampleRate ?? 44100)).toFixed(3)}s</span>
          </div>
          <input type="number" id="inp-loop-modal-end" class="form-control font-mono" min="1" max="${d?.totalFrames ?? 1}" value="${d?.loopEnd ?? 1}" ${disabledPtsAttr} />
        </div>

        <div class="form-group ${isNoLoop ? 'is-conditioned-disabled' : ''}">
          <div class="label-with-val">
            <label for="inp-loop-modal-xfade">
              CROSSFADE (MS)
              ${badgeNoLoop}
            </label>
            <span class="val-pill" id="lbl-loop-xfade-val">${d?.loopCrossfadeMs ?? 20} ms</span>
          </div>
          <input type="range" id="inp-loop-modal-xfade" class="form-range" min="0" max="500" value="${d?.loopCrossfadeMs ?? 20}" ${isNoLoop ? `disabled title="${es ? 'Selecciona un modo de bucle activo para editar el crossfade' : 'Select an active Loop Mode to edit crossfade'}"` : ''} />
        </div>
      </div>

      <div class="loop-action-bar">
        <fieldset class="conditioned-fieldset" ${isNoLoop ? 'disabled' : ''}>
          <div class="loop-action-bar-left ${isNoLoop ? 'is-conditioned-disabled' : ''}">
            <button type="button" class="btn btn-sm ${snapZeroCrossing ? 'btn-accent' : 'btn-outline'}" id="btn-loop-toggle-snap" title="${escHtml(MUSICIAN_TERMS.zcSnap)}">
              ${escHtml(MUSICIAN_TERMS.zcSnap)}: ${snapZeroCrossing ? 'ON' : 'OFF'}
            </button>

            <div class="loop-algo-group">
              <label for="sel-loop-algo-picker">${es ? 'ALGORITMO:' : 'ALGORITHM:'}</label>
              <select id="sel-loop-algo-picker" data-ai-target="loop-algo-selector" class="form-control form-control-sm">
                <option value="pitch_periodic" ${selectedAlgo === 'pitch_periodic' ? 'selected' : ''}>${es ? 'Bloqueo de Período F0 (Autocorr)' : 'F0 Period-Lock (Autocorr)'}</option>
                <option value="ncc_zc" ${selectedAlgo === 'ncc_zc' ? 'selected' : ''}>${es ? 'Correlación Cruzada Normalizada (NCC)' : 'Normalized Cross-Correlation (NCC)'}</option>
                <option value="min_seam_energy" ${selectedAlgo === 'min_seam_energy' ? 'selected' : ''}>${es ? 'Mínima Discontinuidad de Costura' : 'Minimum Seam Discontinuity'}</option>
                <option value="equal_power_xfade" ${selectedAlgo === 'equal_power_xfade' ? 'selected' : ''}>${es ? 'Crossfade de Igual Potencia' : 'Equal-Power Crossfade'}</option>
              </select>
              <button type="button" class="btn btn-sm btn-primary" id="btn-loop-run-autofind" data-ai-target="loop-auto-btn" title="${es ? 'Buscar automáticamente puntos de bucle óptimos sin clics' : 'Automatically find optimal click-free loop points'}">
                ${ICONS.cpu} ${es ? 'Ejecutar Auto-Loop' : 'Run Auto-Loop'}
              </button>
            </div>
          </div>
        </fieldset>

        <div class="loop-action-bar-right">
          <button type="button" class="btn btn-sm btn-accent" id="btn-loop-audition-play" title="${es ? 'Escuchar muestra en bucle continuo' : 'Audition sample in continuous hardware loop'}">
            ${isPlaying ? (es ? '■ Detener Audición' : '■ Stop Audition') : `${ICONS.play} ${es ? 'Reproducir Bucle' : 'Play Loop'}`}
          </button>
        </div>
      </div>
    </div>
  `;
}
