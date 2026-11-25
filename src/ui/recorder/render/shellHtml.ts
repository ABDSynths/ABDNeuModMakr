import type { RecorderContext } from '../types.ts';
import { ICONS } from '../../icons.ts';

/** Estructura estática de la ventana del grabador (las zonas dinámicas quedan vacías). */
export function renderRecorderShell(ctx: RecorderContext, isAutoSampler: boolean, es: boolean): string {
  return `
      <div class="nmm-modal-window nmm-audio-modal-window" role="dialog" aria-modal="true" aria-labelledby="recorder-title" tabindex="-1">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${isAutoSampler ? ICONS.piano : ICONS.mic}</span>
            <span class="nmm-recorder-rec-dot" id="rec-state-dot" aria-hidden="true"></span>
            <h2 id="recorder-title">${es ? 'Grabar — Grabadora de Audio y AutoSampler MIDI' : 'Record — Audio Recorder &amp; MIDI AutoSampler'}</h2>
            <span class="panel-badge badge-muted" id="rec-state-badge">IDLE</span>
          </div>
          <button type="button" class="nmm-modal-close" aria-label="${es ? 'Cerrar' : 'Close'}" id="btn-recorder-close">${ICONS.close}</button>
        </header>

        <div class="nmm-modal-body nmm-audio-modal-body">
          <!-- 1. Studio Input, Mode Selector, LCD, Meters & Transport Deck Card -->
          <div class="nmm-recorder-deck-card">
            <!-- Selector Superior de Modo (Sin islas visuales) -->
            <div class="nmm-recorder-mode-bar">
              <div class="nmm-recorder-mode-pills" role="tablist" aria-label="${es ? 'Modo operativo de grabación' : 'Recorder operating mode'}">
                <span class="nmm-recorder-device-label">${es ? 'FLUJO:' : 'WORKFLOW:'}</span>
                <button type="button" class="btn btn-xs ${!isAutoSampler ? 'btn-accent' : 'btn-outline'}" id="btn-mode-free-audio">
                  ${ICONS.mic} ${es ? 'Grabación Directa de Audio' : 'Direct Audio Recording'}
                </button>
                <button type="button" class="btn btn-xs ${isAutoSampler && ctx.state.autoSamplerConfig.mode === 'auto_sweep' ? 'btn-accent' : 'btn-outline'}" id="btn-mode-as-sweep">
                  ${ICONS.piano} ${es ? 'AutoSampler MIDI (Barrido)' : 'MIDI AutoSampler (Sweep)'}
                </button>
                <button type="button" class="btn btn-xs ${isAutoSampler && ctx.state.autoSamplerConfig.mode === 'live_midi_capture' ? 'btn-accent' : 'btn-outline'}" id="btn-mode-as-live">
                  ${ICONS.wave} ${es ? 'Captura MIDI en Tiempo Real' : 'Real-Time MIDI Capture'}
                </button>
                <button type="button" class="btn btn-xs ${isAutoSampler && ctx.state.autoSamplerConfig.mode === 'drum_map' ? 'btn-accent' : 'btn-outline'}" id="btn-mode-as-drum">
                  ${ICONS.drum} ${es ? 'Muestreo de Batería / Percusión' : 'Drum / Percussion Sampling'}
                </button>
              </div>
            </div>

            <div class="nmm-recorder-devicebar">
              <div class="nmm-recorder-device-left">
                <label class="nmm-recorder-device-label" for="rec-device">${es ? 'ENTRADA AUDIO:' : 'AUDIO IN:'}</label>
                <select id="rec-device" class="form-control form-control-sm nmm-recorder-device-select" aria-label="${es ? 'Dispositivo de entrada' : 'Input device'}"></select>
                <button type="button" class="btn btn-xs btn-outline" id="btn-rec-refresh-devices" title="${es ? 'Actualizar dispositivos de entrada' : 'Refresh input devices'}">${ICONS.refresh} ${es ? 'Reescanear' : 'Rescan'}</button>
                <button type="button" class="btn btn-xs btn-outline" id="btn-rec-enable-mic">${ICONS.mic} ${es ? 'Activar Audio' : 'Enable Audio'}</button>
              </div>
              <div class="nmm-recorder-device-right">
                <span class="val-pill font-mono" id="rec-peak-pill">−∞ dBFS</span>
                <span class="val-pill font-mono" id="rec-class-pill">${es ? 'sin tomas aún' : 'no take yet'}</span>
              </div>
            </div>

            <div class="nmm-recorder-console-grid">
              <div class="nmm-recorder-lcdrow">
                <div class="nmm-recorder-lcd" aria-live="polite">
                  <span id="rec-lcd-time">00:00.0</span>
                </div>
              </div>

              <div class="nmm-recorder-meters" aria-hidden="true">
                <div class="nmm-recorder-meter"><span>L</span><div class="nmm-recorder-meter-track"><div class="nmm-recorder-meter-fill" id="rec-meter-l"></div></div></div>
                <div class="nmm-recorder-meter"><span>R</span><div class="nmm-recorder-meter-track"><div class="nmm-recorder-meter-fill" id="rec-meter-r"></div></div></div>
              </div>

              <div class="nmm-recorder-transport" id="rec-transport"></div>
            </div>
          </div>

          <!-- 1B. Panel Paramétrico Nativo del AutoSampler MIDI (solo activo en modo AutoSampler) -->
          <div id="rec-autosampler-deck-slot"></div>

          <!-- 2 & 3. Waveform Viewport Panel + Noise Gate & DSP/AI Restoration Card -->
          <div class="nmm-recorder-inspector" id="rec-take-inspector"></div>

          <!-- 4. Session Takes Table / List Panel -->
          <div class="nmm-audio-table-panel">
            <div class="nmm-recorder-takes-head">
              <div class="nmm-recorder-takes-head-left">
                <span>${es ? 'TOMAS DE SESIÓN' : 'SESSION TAKES'}</span>
                <span class="val-pill font-mono" id="rec-takes-count">0</span>
              </div>
              <span class="nmm-recorder-takes-hint">${es ? 'Selecciona una toma para inspeccionar forma de onda, capturar Huella de Ruido, rescatar cortes o enviar a Chopper / Sesión' : 'Select a take to inspect waveform, capture Noise Print, rescue cuts, or send to Chopper / Session'}</span>
            </div>
            <div class="nmm-recorder-takes" id="rec-takes"></div>
          </div>
        </div>

        <footer class="nmm-modal-footer">
          <div class="footer-left">
            <button type="button" class="btn btn-ghost" id="btn-recorder-footer-close">${es ? 'Cerrar' : 'Close'}</button>
          </div>
          <div class="footer-right" id="rec-footer-actions"></div>
        </footer>
      </div>`;
}
