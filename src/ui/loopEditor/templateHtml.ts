import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { renderLoopControlsCardHtml } from './templateControlsHtml.ts';
import type { LoopEditorHost } from './types.ts';

export function renderLoopModalHtml(host: LoopEditorHost, seamScore: string, es: boolean): string {
  const d = host.loopData;
  const hasAudio = Boolean(d && d.monoPcm && d.monoPcm.length > 0);

  let formatBadge = es ? 'Sin muestra cargada' : 'No Sample Loaded';
  if (d && hasAudio) {
    const sec = (d.totalFrames / d.sampleRate).toFixed(2);
    formatBadge = `${d.sampleName || (es ? 'Muestra' : 'Sample')} • ${(d.sampleRate / 1000).toFixed(1)} kHz • ${sec}s`;
  }

  const bodyHtml = !hasAudio
    ? `
      <div class="audio-empty-dropzone" id="loop-empty-dropzone">
        <div class="dropzone-icon-ring">
          <span class="dropzone-icon">${ICONS.wave}</span>
        </div>
        <h3 class="dropzone-title">${es ? 'NINGUNA MUESTRA DE AUDIO CARGADA EN EL EDITOR AUTOLOOP' : 'NO AUDIO SAMPLE LOADED IN AUTOLOOP EDITOR'}</h3>
        <p class="dropzone-subtitle">
          ${es ? 'Arrastra y suelta aquí una muestra de audio (.wav, .aif, .flac) o carga un audio de demostración para probar la detección de bucles sin clics y la alineación en paso por cero.' : 'Drag &amp; drop an audio sample here (.wav, .aif, .flac) or load demo audio to test seamless loop detection and zero-crossing alignment.'}
        </p>
        <div class="dropzone-actions">
          <button type="button" class="btn btn-primary" id="btn-loop-browse-file">
            ${ICONS.folder} ${es ? 'Examinar Archivo de Audio...' : 'Browse Audio File...'}
          </button>
          <button type="button" class="btn btn-outline" id="btn-loop-demo-audio">
            ${ICONS.wave} ${es ? 'Cargar Bucle Sostenido Demo' : 'Load Demo Sustained Loop'}
          </button>
        </div>
        <div class="dropzone-hint">
          ${es ? 'AutoLoop analiza periodicidad tonal, correlación cruzada (NCC) y costuras de paso por cero para eliminar clics durante la reproducción sostenida.' : 'AutoLoop analyzes pitch periodicity, cross-correlation (NCC), and zero-crossing seams to eliminate clicks during sustained playback.'}
        </div>
      </div>
    `
    : `
      <div class="nmm-audio-viewport-panel">
        <div class="loop-viewport-toolbar">
          <div class="nmm-audio-zoom-group">
            <span class="toolbar-label">ZOOM:</span>
            <button type="button" class="btn btn-xs btn-outline" id="btn-loop-zoom-out" title="${es ? 'Alejar forma de onda' : 'Zoom Out Waveform'}">-</button>
            <span class="val-pill" id="lbl-loop-zoom">${host.zoomFactor.toFixed(1)}x</span>
            <button type="button" class="btn btn-xs btn-outline" id="btn-loop-zoom-in" title="${es ? 'Acercar forma de onda' : 'Zoom In Waveform'}">+</button>
            <button type="button" class="btn btn-xs btn-outline" id="btn-loop-zoom-fit" title="${es ? 'Encajar forma de onda completa' : 'Fit Entire Waveform'}">${es ? 'Encajar' : 'Fit'}</button>
          </div>
          <div class="loop-toolbar-right">
            <span class="loop-seam-quality-badge" id="badge-seam-score" title="${es ? 'Puntuación de continuidad de empalme sin clics' : 'Click-free splice continuity score'}">
              ${es ? 'Calidad Costura:' : 'Seam Match:'} <strong>${seamScore}%</strong>
            </span>
            <button type="button" class="btn btn-xs btn-outline" id="btn-loop-change-file" title="${es ? 'Abrir otro archivo de audio' : 'Open another audio file'}">
              ${ICONS.folder} ${es ? 'Reemplazar Archivo...' : 'Replace File...'}
            </button>
          </div>
        </div>

        <div class="nmm-audio-canvas-wrap" id="loop-canvas-wrapper">
          <canvas
            id="loop-editor-canvas"
            height="160"
            tabindex="0"
            role="application"
            aria-label="${es ? 'Editor de forma de onda y puntos de bucle' : 'Waveform and loop points editor'}"
            title="${es ? 'Atajos de teclado: ←/→ mover L-START ±1 frame (Shift ±100) · Alt+←/→ mover L-END ±1 frame (Alt+Shift ±100) · Espacio reproducir/detener bucle · +/- zoom' : 'Keyboard shortcuts: ←/→ move L-START ±1 frame (Shift ±100) · Alt+←/→ move L-END ±1 frame (Alt+Shift ±100) · Space play/stop loop · +/- zoom'}"
          ></canvas>
        </div>

        <div class="nmm-audio-canvas-legend">
          <span>${es ? 'Arrastra los marcadores <strong>L-START</strong> (Verde) o <strong>L-END</strong> (Cian)' : 'Drag <strong>L-START</strong> (Green) or <strong>L-END</strong> (Cyan) markers'}</span>
          <span>• ${es ? 'Sombreado ámbar = Fundido cruzado (Crossfade)' : 'Shaded amber = Crossfade'}</span>
          <span>• ${es ? 'Panel derecho = Lupa de Costura Paso por Cero (&plusmn;64 smp)' : 'Right pane = Zero-Crossing Seam Magnifier (&plusmn;64 smp)'}</span>
          <span>• ${es ? 'Teclado: ←/→ L-START · Alt+←/→ L-END · Espacio reproducir' : 'Keys: ←/→ L-START · Alt+←/→ L-END · Space play'}</span>
        </div>
      </div>

      ${renderLoopControlsCardHtml(
        d,
        host.snapZeroCrossing,
        host.selectedAlgo,
        Boolean(host.context.isAuditionPlaying?.()),
        es
      )}
    `;

  return `
    <div class="nmm-modal-window nmm-audio-modal-window" role="dialog" aria-modal="true" aria-labelledby="loop-modal-title">
      <header class="nmm-modal-header">
        <div class="nmm-modal-header-title">
          <span class="nmm-modal-header-icon">${ICONS.wave}</span>
          <h2 id="loop-modal-title">${es ? 'Editor de Bucle — Forma de Onda y Lupa de Costura Paso por Cero' : 'Loop Editor — Waveform &amp; Zero-Crossing Seam Magnifier'}</h2>
          <span class="panel-badge ${hasAudio ? 'badge-ai-on' : 'badge-muted'}">
            ${escHtml(formatBadge)}
          </span>
        </div>
        <button type="button" class="nmm-modal-close" aria-label="${es ? 'Cerrar' : 'Close'}" id="btn-loop-modal-close">
          ${ICONS.close}
        </button>
      </header>

      <div class="nmm-modal-body nmm-audio-modal-body">
        <input type="file" id="inp-loop-file-picker" accept=".wav,.aif,.aiff,.aifc,.flac,.mp3,.ogg,.oga,.m4a,.aac,.opus,.webm,.caf,.ncw,audio/*" class="is-hidden-file" />
        ${bodyHtml}
      </div>

      <footer class="nmm-modal-footer">
        <div class="footer-left">
          <button type="button" class="btn btn-ghost" id="btn-loop-modal-discard">${es ? 'Descartar y Cerrar' : 'Discard &amp; Close'}</button>
        </div>
        <div class="footer-right">
          ${
            hasAudio
              ? `<button type="button" class="btn btn-primary" id="btn-loop-modal-apply">
                  ${ICONS.check} ${es ? 'Aplicar Puntos de Bucle' : 'Apply Loop Points'}
                </button>`
              : ''
          }
        </div>
      </footer>
    </div>
  `;
}
