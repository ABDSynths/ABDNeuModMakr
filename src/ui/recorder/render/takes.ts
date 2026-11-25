import type { RecorderContext } from '../types.ts';
import { isEs } from '../../../core/i18n.ts';
import { ICONS } from '../../icons.ts';
import { escHtml } from '../../escape.ts';

export function renderTakes(ctx: RecorderContext): void {
  const list = ctx.state.backdropEl?.querySelector('#rec-takes');
  const count = ctx.state.backdropEl?.querySelector('#rec-takes-count');
  if (!list) return;
  const es = isEs();
  if (count) count.textContent = String(ctx.state.takes.length);
  if (ctx.state.takes.length === 0) {
    list.innerHTML = `<div class="nmm-recorder-takes-empty">${es ? 'Aún no hay tomas — activa la entrada de audio y pulsa REC / INICIAR BARRIDO.' : 'No takes yet — enable audio input and press REC / START SWEEP.'}</div>`;
    return;
  }
  const activeId = ctx.getSelectedTake()?.id ?? null;
  list.innerHTML = ctx.state.takes
    .map((t) => {
      const cls = t.take.classification === 'unknown' ? (es ? 'sin clasificar' : 'unclassified') : t.take.classification;
      const isSelected = t.id === activeId;
      const sliceBadge = t.manifest
        ? `<span class="panel-badge badge-ai-on">${t.manifest.events.length} ${es ? 'cortes MIDI' : 'MIDI cuts'}</span>`
        : `<span class="panel-badge badge-ai-on">${escHtml(cls)} ${(t.take.classificationConfidence * 100).toFixed(0)}%</span>`;
      return `
        <div class="nmm-recorder-take${isSelected ? ' is-selected' : ''}" data-take-id="${escHtml(t.id)}">
          <span class="nmm-recorder-take-name">${escHtml(t.name)}</span>
          <span class="val-pill font-mono">${t.take.durationSec.toFixed(2)}s · ${t.take.peakDbfs.toFixed(1)} dBFS · ${(t.take.sampleRate / 1000).toFixed(0)}k</span>
          ${sliceBadge}
          <span class="nmm-recorder-take-actions">
            <button type="button" class="btn btn-xs btn-outline" data-act="audition" title="${es ? 'Escuchar toma' : 'Audition take'}">${ICONS.play}</button>
            <button type="button" class="btn btn-xs btn-outline" data-act="chopper" title="${es ? 'Enviar a Audio Chopper / AutoSlicer' : 'Send to Audio Chopper / AutoSlicer'}">${ICONS.scissors}</button>
            ${
              ctx.state.context.onInjectTakeIntoSession || ctx.state.context.onInjectAutoSampledInstrument
                ? `<button type="button" class="btn btn-xs btn-outline" data-act="inject" title="${es ? 'Inyectar en Sesión' : 'Inject into Session'}">${ICONS.plus}</button>`
                : ''
            }
            <button type="button" class="btn btn-xs btn-outline" data-act="download" title="${es ? 'Descargar WAV' : 'Download WAV'}">${ICONS.download}</button>
            <button type="button" class="btn btn-xs btn-outline" data-act="delete" title="${es ? 'Eliminar toma' : 'Delete take'}">${ICONS.trash}</button>
          </span>
        </div>`;
    })
    .join('');

  list.querySelectorAll<HTMLElement>('.nmm-recorder-take').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button[data-act]')) return;
      const id = row.getAttribute('data-take-id');
      if (id) ctx.selectTake(id);
    });
  });

  list.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = btn.closest('[data-take-id]');
      const id = row?.getAttribute('data-take-id');
      if (!id) return;
      const act = btn.getAttribute('data-act');
      if (act === 'audition') ctx.auditionTake(id);
      else if (act === 'chopper') ctx.sendTakeToChopper(id);
      else if (act === 'inject') ctx.injectTakeIntoSession(id);
      else if (act === 'download') ctx.downloadTake(id);
      else if (act === 'delete') ctx.deleteTake(id);
    });
  });
}
