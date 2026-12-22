import type { DetectedSlice } from '@abdsynths/shared/contracts/types/loopSlicer.ts';
import { isEs } from '../../core/i18n.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { midiToNoteName } from '../ZoneRibbon.ts';
import type { ChopperContext } from './types.ts';
import { drawMagnifierCanvas, drawWaveformCanvas } from './canvasOps.ts';
import { buildChopperHtml } from './chopperRenderTemplate.ts';
export function render(ui: ChopperContext): void {
  if (!ui.state.backdropEl) {
    ui.state.backdropEl = document.createElement('div');
    ui.state.backdropEl.className = 'nmm-modal-backdrop nmm-chopper-backdrop';
    document.body.appendChild(ui.state.backdropEl);

    ui.state.backdropEl.addEventListener('click', (e) => {
      if (e.target === ui.state.backdropEl) ui.close();
    });
    // Escape + Tab los gestiona la trampa de foco compartida (ver open()).
  }

  ui.state.backdropEl.innerHTML = buildChopperHtml(ui);
  ui.bindEvents();
  if (ui.state.pcm.length > 0) {
    drawWaveformCanvas(ui);
    drawMagnifierCanvas(ui);
  }
}


export function renderTableRows(ui: ChopperContext, slices: DetectedSlice[]): string {
  const es = isEs();
  if (slices.length === 0) {
    return `<tr><td colspan="9" class="nmm-recorder-takes-empty">${es ? 'No se detectaron cortes. Ajusta el control de sensibilidad arriba.' : 'No slices detected. Adjust sensitivity slider above.'}</td></tr>`;
  }
  return slices
    .map((sl) => {
      const isSel = sl.id === ui.state.selectedSliceId;
      const isPlaying = sl.id === ui.state.playingSliceId;
      const isSilence = sl.isSilence;

      return `
        <tr class="zone-table-row ${isSel ? 'is-selected' : ''} ${isSilence ? 'is-silence-row' : ''}" data-slice-id="${sl.id}">
          <td>${sl.index}</td>
          <td>${sl.startSec.toFixed(2)}s..${sl.endSec.toFixed(2)}s</td>
          <td>${(sl.durationSec * 1000).toFixed(0)} ms</td>
          <td>
            ${isSilence ? `<span class="val-pill">${es ? 'Silencio' : 'Silence'}</span>` : `<span class="chopper-param-val">${escHtml(sl.label)}</span>`}
          </td>
          <td>${isSilence ? '—' : `${sl.rootKey} (${midiToNoteName(sl.rootKey)})`}</td>
          <td>${isSilence ? '—' : `${sl.lowKey}..${sl.highKey}`}</td>
          <td>${isSilence ? '—' : `${sl.lowVel}..${sl.highVel}`}</td>
          <td>${sl.peakDb}dB / ${sl.rmsDb}dB</td>
          <td>
            <button type="button" class="btn btn-xs btn-ghost btn-play-slice" data-slice-id="${sl.id}" title="${es ? 'Escuchar rebanada (one-shot)' : 'Audition slice one-shot'}">
              ${isPlaying ? ICONS.stop : ICONS.play}
            </button>
            <button type="button" class="btn btn-xs ${isSilence ? 'btn-outline' : 'btn-ghost'} btn-toggle-silence-row" data-slice-id="${sl.id}" title="${isSilence ? (es ? 'Activar (Marcar como activo)' : 'Unmute (Mark as active)') : (es ? 'Silenciar (Marcar como silencio)' : 'Mute (Mark as silence)')}">
              ${isSilence ? (es ? 'Activar' : 'Unmute') : (es ? 'Silenciar' : 'Mute')}
            </button>
            <button type="button" class="btn btn-xs btn-ghost btn-danger-hover btn-delete-slice" data-slice-id="${sl.id}" title="${es ? 'Eliminar marcador de corte' : 'Remove slice marker'}">
              ${ICONS.trash}
            </button>
          </td>
        </tr>
      `;
    })
    .join('');
}

export function updateMagnifierHeader(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;
  const es = isEs();
  const activeCutFrame = ui.getActiveCutFrame();
  const isCutManual = ui.isBoundaryManual(activeCutFrame);
  const cutSampleVal = ui.state.pcm.length > 0 && activeCutFrame < ui.state.pcm.length ? ui.state.pcm[activeCutFrame] : 0;
  const isZeroCrossingGood = ui.checkZeroCrossing(activeCutFrame);

  const titleBox = ui.state.backdropEl.querySelector('.chopper-magnifier-title-box');
  if (titleBox) {
    titleBox.innerHTML = `
      <span>${ICONS.wave}</span>
      <span>${es ? 'LUPA DE PUNTO DE CORTE (±256 smp):' : 'CUT POINT MAGNIFIER (±256 smp):'}</span>
      <button type="button" class="btn btn-xs btn-outline" id="btn-mag-prev-cut" title="${es ? 'Frontera de corte anterior' : 'Previous slice boundary'}">&lt; ${es ? 'Corte Ant.' : 'Prev Cut'}</button>
      <strong>${es ? 'Frontera' : 'Boundary'} #${ui.state.activeBoundaryIndex}</strong>
      ${isCutManual ? `<span class="badge-manual-cuts">${es ? 'CORTE MANUAL' : 'MANUAL CUT'}</span>` : ''}
      <button type="button" class="btn btn-xs btn-outline" id="btn-mag-next-cut" title="${es ? 'Siguiente frontera de corte' : 'Next slice boundary'}">${es ? 'Sig. Corte' : 'Next Cut'} &gt;</button>
      <span class="val-pill font-mono">${activeCutFrame.toLocaleString()} smp (${((activeCutFrame / ui.state.sampleRate) * 1000).toFixed(1)} ms)</span>
      <span class="${isZeroCrossingGood ? 'pill-zc-good' : 'pill-zc-warn'}">
        ${isZeroCrossingGood ? '0-X MATCH' : `0-X OFFSET (${(cutSampleVal * 100).toFixed(1)}%)`}
      </span>
    `;

    ui.state.backdropEl.querySelector('#btn-mag-prev-cut')?.addEventListener('click', () => ui.navigateBoundary(-1));
    ui.state.backdropEl.querySelector('#btn-mag-next-cut')?.addEventListener('click', () => ui.navigateBoundary(1));
  }
}

export function refreshTable(ui: ChopperContext): void {
  if (!ui.state.backdropEl) return;
  const tbody = ui.state.backdropEl.querySelector('#chopper-tbody');
  if (tbody && ui.state.currentResult) {
    tbody.innerHTML = renderTableRows(ui, ui.state.currentResult.slices);
    ui.bindTableEvents();
  }
}
