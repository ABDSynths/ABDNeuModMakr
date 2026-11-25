import { getDrumMapFormatSpecificationHelpText } from '../../../core/autoSampler/drumMapParser.ts';
import { escHtml } from '../../escape.ts';
import { ICONS } from '../../icons.ts';
import type { RecorderContext } from '../types.ts';

export function renderDeckPanelsAndToolbarHtml(
  ctx: RecorderContext,
  params: {
    isLive: boolean;
    isDrum: boolean;
    recordedCount: number;
    pendingCount: number;
    canResume: boolean;
    es: boolean;
  }
): string {
  const { isLive, isDrum, recordedCount, pendingCount, canResume, es } = params;
  const cfg = ctx.state.autoSamplerConfig;
  const selectedTake = ctx.getSelectedTake();

  const drumHelpPanel =
    isDrum && ctx.state.showDrumHelpPanel
      ? `<div class="raw-card">
          <div class="nmm-recorder-inspector-head">
            <span class="raw-card-title">${es ? 'ESPECIFICACIÓN TÉCNICA PARA MAPAS DE BATERÍA (.TXT / .JSON / .YAML)' : 'TECHNICAL SPECIFICATION FOR DRUM HIT-NAME MAPS (.TXT / .JSON / .YAML)'}</span>
            <div class="nmm-recorder-dsp-right">
              <button type="button" class="btn btn-xs btn-outline" data-dl-template="txt">${ICONS.download} ${es ? 'Plantilla' : 'Template'} .txt</button>
              <button type="button" class="btn btn-xs btn-outline" data-dl-template="json">${ICONS.download} ${es ? 'Plantilla' : 'Template'} .json</button>
              <button type="button" class="btn btn-xs btn-outline" data-dl-template="yaml">${ICONS.download} ${es ? 'Plantilla' : 'Template'} .yaml</button>
            </div>
          </div>
          <pre class="nmm-drum-help-pre">${escHtml(getDrumMapFormatSpecificationHelpText())}</pre>
        </div>`
      : '';

  const manualExtractorPanel =
    isDrum && ctx.state.showManualExtractorPanel
      ? `<div class="raw-card">
          <span class="raw-card-title">${es ? 'PEGAR TABLA DE MANUAL DE BATERÍA (EJ. "36 Bass Drum 1" O "C1: Kick")' : 'PASTE RAW DRUM MANUAL TABLE (E.G. "36 Bass Drum 1" OR "C1: Kick")'}</span>
          <textarea id="as-manual-raw-text" class="form-control font-mono" rows="3" placeholder="36 = Kick Drum&#10;38 = Snare Acoustic&#10;42 = Closed Hat&#10;46 = Open Hat"></textarea>
          <div class="nmm-recorder-dsp-right">
            <button type="button" class="btn btn-xs btn-accent" id="btn-as-run-manual-extract">${ICONS.check} ${es ? 'Extraer Texto a Drum Map' : 'Parse Manual Text into Drum Map'}</button>
          </div>
        </div>`
      : '';

  const matrixLabel = isLive
    ? es
      ? `CAPTURA MIDI EN VIVO (${selectedTake?.manifest?.events.length ?? 0} NOTAS REGISTRADAS):`
      : `LIVE MIDI CAPTURE (${selectedTake?.manifest?.events.length ?? 0} RECORDED NOTES):`
    : es
      ? `MATRIZ PROGRAMADA (${ctx.state.activeSchedule.length} CELDAS · ${recordedCount} HECHAS · ${pendingCount} PENDIENTES):`
      : `SCHEDULE MATRIX (${ctx.state.activeSchedule.length} CELLS · ${recordedCount} DONE · ${pendingCount} PENDING):`;

  const resumeBtn = canResume
    ? `<button type="button" class="btn btn-xs btn-accent" id="btn-as-resume" title="${es ? 'Continuar grabando solo las celdas pendientes o fallidas desde donde se paró' : 'Continue recording only pending or failed cells from where it stopped'}">
        ${ICONS.play} ${es ? `Continuar desde donde se paró (${pendingCount})` : `Resume from where it stopped (${pendingCount})`}
      </button>`
    : '';

  const rescueControls = selectedTake?.manifest
    ? `
      <label class="toolbar-label" for="as-rescue-offset">OFFSET (ms):</label>
      <input type="number" id="as-rescue-offset" class="form-control form-control-sm font-mono cfg-ordinal-input" value="${cfg.extraLatencyOffsetMs}" min="-500" max="500" step="5" title="${es ? 'Desplazamiento de rescate (± ms) si la latencia hardware desplazó las marcas NoteOn' : 'Rescue cut offset (± ms) if hardware latency shifted NoteOn markers'}" />
      <button type="button" class="btn btn-xs btn-outline" id="btn-as-reparse" title="${es ? 'Re-ejecutar corte determinista y AutoLoop sobre la toma continua ya grabada sin volver a grabar' : 'Re-run deterministic slicing & AutoLoop on the already recorded continuous take without re-recording'}">
        ${ICONS.refresh} ${es ? 'Re-ejecutar Corte + AutoLoop' : 'Re-run Slice + AutoLoop'}
      </button>
    `
    : '';

  const gridArea =
    isLive && (!selectedTake?.manifest || selectedTake.manifest.events.length === 0)
      ? `<div class="nmm-recorder-takes-empty">${es ? 'Modo Captura MIDI en Tiempo Real: no se muestra matriz previa porque las notas y velocidades se registran dinámicamente a medida que interpretas en tu teclado o controlador MIDI.' : 'Real-Time MIDI Capture Mode: no preview matrix is shown because notes and velocities are recorded dynamically as you play on your MIDI keyboard or controller.'}</div>`
      : '<div class="nmm-autosampler-grid-wrap" id="as-cells-grid" aria-label="AutoSampler Notes x Velocities Grid"></div>';

  return `
    ${drumHelpPanel}
    ${manualExtractorPanel}

    <div class="nmm-recorder-dsp-toolbar">
      <div class="nmm-recorder-dsp-left">
        <span class="toolbar-label">${matrixLabel}</span>
        <label class="batch-check" title="${es ? 'Limpiar DC offset y restar Huella de Ruido pre-roll en la toma continua ANTES de cortar' : 'Clean DC offset and subtract pre-roll Noise Print on the continuous take BEFORE slicing'}">
          <input type="checkbox" class="articulation-checkbox switch--sm" id="as-chk-clean" ${cfg.cleanBeforeSlice ? 'checked' : ''} />
          <span>${es ? 'Limpiar antes de cortar' : 'Clean before slice'}</span>
        </label>
        <label class="batch-check" title="${es ? 'Buscar bucles de sostenido en paso por cero estrictamente entre NoteOn y NoteOff (nunca en la cola release)' : 'Search zero-crossing sustain loops strictly between NoteOn and NoteOff (never inside the release tail)'}">
          <input type="checkbox" class="articulation-checkbox switch--sm" id="as-chk-autoloop" ${cfg.autoLoopSustained ? 'checked' : ''} />
          <span>AutoLoop (NoteOn..NoteOff)</span>
        </label>
        <label class="batch-check" title="${es ? 'Medir F0 real en la región sostenida y ajustar detuneCents (-50..+50) para compensar deriva analógica' : 'Measure real F0 in sustained region and set detuneCents (-50..+50) for analog drift compensation'}">
          <input type="checkbox" class="articulation-checkbox switch--sm" id="as-chk-detune" ${cfg.autoCompensateAnalogDetune ? 'checked' : ''} />
          <span>${es ? 'Comp. Desafinación Analógica F0' : 'Analog F0 Detune Comp'}</span>
        </label>
      </div>

      <div class="nmm-recorder-dsp-right">
        ${resumeBtn}
        ${rescueControls}
      </div>
    </div>

    ${gridArea}
  `;
}
