import { FACTORY_DRUM_MAP_PRESETS } from '../../../core/autoSampler/drumMapParser.ts';
import type { AutoSamplerConfig } from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { escHtml } from '../../escape.ts';
import { ICONS } from '../../icons.ts';
import type { RecorderContext } from '../types.ts';

export function renderDeckHeaderHtml(
  ctx: RecorderContext,
  isLive: boolean,
  isDrum: boolean,
  es: boolean
): string {
  const cfg = ctx.state.autoSamplerConfig;
  const title = isLive
    ? es
      ? 'CAPTURA MIDI EN TIEMPO REAL (AUDIO + REGISTRO MIDI)'
      : 'REAL-TIME MIDI PERFORMANCE CAPTURE (AUDIO + MIDI LOG)'
    : isDrum
      ? es
        ? 'AUTOSAMPLER DE PERCUSIÓN Y BATERÍA'
        : 'PERCUSSION & DRUM KIT AUTOSAMPLER'
      : es
        ? 'BARRIDO PARAMÉTRICO DE AUTOSAMPLER MIDI'
        : 'PARAMETRIC MIDI AUTOSAMPLER SWEEP';
  const pilotPill = ctx.state.pilotDiagnosticText
    ? `<span class="val-pill font-mono">${escHtml(ctx.state.pilotDiagnosticText)}</span>`
    : `<span class="val-pill font-mono">RTL: ${cfg.calibratedLatencyMs.toFixed(1)} ms (${cfg.calibratedLatencySamples} smp)</span>`;
  const rec = ctx.state.lastPilotRecommendation;
  const applyPilotBtn = rec
    ? `<button type="button" class="btn btn-xs btn-accent" id="btn-as-apply-pilot-rtl" title="${es ? `Aplicar RTL medida (${rec.latencyMs.toFixed(1)} ms) y recomendaciones de envolvente` : `Apply measured RTL (${rec.latencyMs.toFixed(1)} ms) and envelope recommendations`}">
        ${ICONS.check} ${es ? `Aplicar RTL medida (${rec.latencyMs.toFixed(1)} ms)` : `Apply measured RTL (${rec.latencyMs.toFixed(1)} ms)`}
      </button>`
    : '';

  return `
    <div class="nmm-recorder-inspector-head">
      <span class="nmm-recorder-inspector-title">
        ${isDrum ? ICONS.drum : ICONS.piano}
        ${title}
      </span>
      <div class="nmm-recorder-dsp-right">
        ${pilotPill}
        ${applyPilotBtn}
        <button type="button" class="btn btn-xs btn-outline" id="btn-as-rescan-midi" title="${es ? 'Reescanear puertos WebMIDI' : 'Rescan WebMIDI ports'}">
          ${ICONS.refresh} ${es ? 'Puertos MIDI' : 'MIDI Ports'}
        </button>
        <button type="button" class="btn btn-xs btn-outline" id="btn-as-pilot-test" title="${es ? 'Disparar 1 nota piloto (C4) para medir latencia RTL, clipping y suelo de ruido' : 'Fire 1 pilot note (C4) to measure RTL latency, clipping, and noise floor'}">
          ${ICONS.zap} ${es ? 'Probar 1 Nota / Calibrar' : 'Test 1 Note / Calibrate'}
        </button>
      </div>
    </div>
  `;
}

export function renderMidiAndEnvelopeFieldsHtml(
  cfg: AutoSamplerConfig,
  isLive: boolean,
  isDrum: boolean,
  maxOctaves: number,
  es: boolean
): string {
  const melodicFields =
    !isLive && !isDrum
      ? `
        <div class="form-group">
          <div class="label-with-val">
            <label for="as-start-octave">${es ? 'OCTAVA INICIAL Y CANTIDAD' : 'START OCTAVE &amp; COUNT'}</label>
            <span class="val-pill font-mono">C${cfg.startOctave} (${cfg.octaveCount} oct · max ${maxOctaves})</span>
          </div>
          <div class="cfg-inline-row">
            <select id="as-start-octave" class="form-control form-control-sm cfg-flex-1">
              ${[0, 1, 2, 3, 4, 5, 6]
                .map(
                  (o) =>
                    `<option value="${o}" ${cfg.startOctave === o ? 'selected' : ''}>C${o} (MIDI ${(o + 1) * 12})</option>`
                )
                .join('')}
            </select>
            <input type="number" id="as-octave-count" class="form-control form-control-sm font-mono cfg-ordinal-input" min="1" max="${maxOctaves}" value="${cfg.octaveCount}" ${maxOctaves <= 1 ? `disabled title="${es ? 'Desde C6 solo cabe 1 octava dentro del rango MIDI 0..127' : 'From C6 only 1 octave fits within MIDI range 0..127'}"` : `title="${es ? `Número de octavas (1..${maxOctaves} desde C${cfg.startOctave})` : `Number of octaves (1..${maxOctaves} from C${cfg.startOctave})`}"`} />
          </div>
        </div>

        <div class="form-group">
          <div class="label-with-val">
            <label for="as-notes-per-oct">${es ? 'NOTAS POR OCTAVA' : 'NOTES PER OCTAVE'}</label>
            <span class="val-pill font-mono">${cfg.notesPerOctave}/oct</span>
          </div>
          <select id="as-notes-per-oct" class="form-control form-control-sm">
            <option value="1" ${cfg.notesPerOctave === 1 ? 'selected' : ''}>${es ? '1 por octava (Solo raíces C · cada 12 st)' : '1 per octave (Roots C only · 12 st)'}</option>
            <option value="2" ${cfg.notesPerOctave === 2 ? 'selected' : ''}>${es ? '2 por octava (Tritono · cada 6 st)' : '2 per octave (Tritone · every 6 st)'}</option>
            <option value="3" ${cfg.notesPerOctave === 3 ? 'selected' : ''}>${es ? '3 por octava (3ª Mayores · cada 4 st)' : '3 per octave (Major 3rds · every 4 st)'}</option>
            <option value="4" ${cfg.notesPerOctave === 4 ? 'selected' : ''}>${es ? '4 por octava (3ª Menores · cada 3 st)' : '4 per octave (Minor 3rds · every 3 st)'}</option>
            <option value="6" ${cfg.notesPerOctave === 6 ? 'selected' : ''}>${es ? '6 por octava (Tonos enteros · cada 2 st)' : '6 per octave (Whole tones · every 2 st)'}</option>
            <option value="12" ${cfg.notesPerOctave === 12 ? 'selected' : ''}>${es ? '12 por octava (Cromático · cada 1 st)' : '12 per octave (Chromatic · every 1 st)'}</option>
          </select>
        </div>
      `
      : '';

  const drumFields = isDrum
    ? `
      <div class="form-group nmm-as-drum-group">
        <div class="label-with-val">
          <label for="as-drum-preset">${es ? 'KIT DE PERCUSIÓN / DRUM MAP' : 'PERCUSSION KIT / DRUM MAP'}</label>
          <span class="val-pill font-mono">${cfg.drumMap ? `${escHtml(cfg.drumMap.kitName)} (${cfg.drumMap.hits.length} hits)` : 'Standard Kit'}</span>
        </div>
        <div class="cfg-inline-row">
          <select id="as-drum-preset" class="form-control form-control-sm cfg-flex-1">
            ${Object.entries(FACTORY_DRUM_MAP_PRESETS)
              .map(
                ([k, v]) =>
                  `<option value="${escHtml(k)}" ${(cfg.drumMap?.kitName ?? FACTORY_DRUM_MAP_PRESETS.tr808_909.kitName) === v.kitName ? 'selected' : ''}>${escHtml(v.kitName)}</option>`
              )
              .join('')}
          </select>
          <label class="btn btn-xs btn-outline" for="as-drum-file-inp" title="${es ? 'Importar mapa de golpes .txt, .json o .yaml' : 'Import .txt, .json, or .yaml drum hit-name map'}">
            ${ICONS.upload} ${es ? 'Importar' : 'Import'}
          </label>
          <input type="file" id="as-drum-file-inp" accept=".txt,.csv,.json,.yaml,.yml" hidden />
          <button type="button" class="btn btn-xs btn-outline" id="btn-as-paste-manual" title="${es ? 'Pegar tabla desde manual PDF para extraer notas y nombres' : 'Paste table from PDF manual to extract notes and names'}">
            ${ICONS.sparkle} ${es ? 'Pegar Tabla' : 'Paste Table'}
          </button>
          <button type="button" class="btn btn-xs btn-outline" id="btn-as-drum-spec" title="${es ? 'Ver especificación y descargar plantillas' : 'View specification and download templates'}">
            ? ${es ? 'Plantillas' : 'Templates'}
          </button>
        </div>
      </div>
    `
    : '';

  return `
    <fieldset class="conditioned-fieldset" ${isLive ? 'disabled' : ''}>
      <div class="form-group ${isLive ? 'is-conditioned-disabled' : ''}">
        <div class="label-with-val">
          <label for="as-midi-out">
            MIDI OUT (SYNTH / VST)
            ${isLive ? `<span class="cond-reason-badge">${es ? 'SOLO BARRIDO' : 'SWEEP ONLY'}</span>` : ''}
          </label>
          <span class="val-pill font-mono">CH ${cfg.midiChannel}</span>
        </div>
        <div class="cfg-inline-row">
          <select id="as-midi-out" class="form-control form-control-sm cfg-flex-1"></select>
          <input type="number" id="as-midi-ch" class="form-control form-control-sm font-mono cfg-ordinal-input" min="1" max="16" value="${cfg.midiChannel}" title="${es ? 'Canal MIDI (1..16)' : 'MIDI Channel (1..16)'}" />
        </div>
      </div>
    </fieldset>

    <fieldset class="conditioned-fieldset" ${!isLive ? 'disabled' : ''}>
      <div class="form-group ${!isLive ? 'is-conditioned-disabled' : ''}">
        <div class="label-with-val">
          <label for="as-midi-in">
            MIDI IN (KEYBOARD / CONTROLLER)
            ${!isLive ? `<span class="cond-reason-badge">${es ? 'SOLO EN VIVO' : 'LIVE ONLY'}</span>` : ''}
          </label>
          <span class="val-pill font-mono">${isLive ? (es ? 'ACTIVO' : 'ACTIVE') : (es ? 'SOLO VIVO' : 'LIVE ONLY')}</span>
        </div>
        <select id="as-midi-in" class="form-control form-control-sm"></select>
      </div>
    </fieldset>

    ${melodicFields}
    ${drumFields}

    <fieldset class="conditioned-fieldset" ${isLive ? 'disabled' : ''}>
      <div class="form-group ${isLive ? 'is-conditioned-disabled' : ''}">
        <div class="label-with-val">
          <label for="as-gate-ms">
            ${es ? 'DURACIÓN DE NOTA (GATE)' : 'NOTE DURATION (GATE)'}
            ${isLive ? `<span class="cond-reason-badge">${es ? 'SOLO BARRIDO' : 'SWEEP ONLY'}</span>` : ''}
          </label>
          <span class="val-pill font-mono">${isLive ? 'REAL-TIME KEY' : `${cfg.gateDurationMs} ms`}</span>
        </div>
        <input type="number" id="as-gate-ms" class="form-control form-control-sm font-mono" min="80" max="15000" step="50" value="${cfg.gateDurationMs}" title="${es ? 'Duración de puerta (NoteOn a NoteOff en ms)' : 'Gate duration (NoteOn to NoteOff in ms)'}" />
      </div>
    </fieldset>

    <div class="form-group">
      <div class="label-with-val">
        <label for="as-release-mode">${es ? 'MODO DE COLA RELEASE Y MÁX' : 'RELEASE TAIL MODE &amp; MAX'}</label>
        <span class="val-pill font-mono">${cfg.releaseMode === 'auto_decay' ? `Auto-Decay (max ${cfg.maxReleaseMs}ms)` : `Fixed ${cfg.maxReleaseMs}ms`}</span>
      </div>
      <div class="cfg-inline-row">
        <select id="as-release-mode" class="form-control form-control-sm cfg-flex-1" title="${es ? 'Al enviar NoteOff el sonido puede seguir sonando: Auto-Decay espera hasta caer al suelo de ruido; Fijo espera los ms exactos' : 'When NoteOff is sent, sound may keep ringing: Auto-Detect waits until decay hits noise floor; Fixed waits exact ms'}">
          <option value="auto_decay" ${cfg.releaseMode === 'auto_decay' ? 'selected' : ''}>${es ? 'Auto-Decaimiento a Silencio' : 'Auto-Decay to Silence'}</option>
          <option value="fixed_time" ${cfg.releaseMode === 'fixed_time' ? 'selected' : ''}>${es ? 'Tiempo de Release Fijo' : 'Fixed Release Time'}</option>
        </select>
        <input type="number" id="as-release-ms" class="form-control form-control-sm font-mono cfg-ordinal-input" min="100" max="20000" step="100" value="${cfg.maxReleaseMs}" title="${es ? 'Tiempo máximo de cola release / Duración fija (ms)' : 'Max release timeout / Fixed release duration (ms)'}" />
      </div>
    </div>
  `;
}
