import type { RecorderContext } from '../types.ts';
import type { RecorderState } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import { isEs } from '../../../core/i18n.ts';
import { ICONS } from '../../icons.ts';
import { STATE_BADGE } from '../recorderUtils.ts';

export function renderTransport(ctx: RecorderContext): void {
  const box = ctx.state.backdropEl?.querySelector('#rec-transport');
  if (!box) return;
  const es = isEs();
  const isAsSweep =
    ctx.state.operatingMode === 'midi_autosampler' &&
    ctx.state.autoSamplerConfig.mode !== 'live_midi_capture';
  const recLabel = isAsSweep ? (es ? 'INICIAR BARRIDO' : 'START SWEEP') : 'REC';
  box.innerHTML = `
      <button type="button" class="btn btn-sm btn-danger-solid" id="btn-rec-record" title="${es ? 'Grabar / iniciar barrido AutoSampler' : 'Record / start AutoSampler sweep'}">${ICONS.record} ${recLabel}</button>
      <button type="button" class="btn btn-sm btn-outline" id="btn-rec-stop" title="${es ? 'Detener y conservar toma' : 'Stop and keep take'}">${ICONS.stop} ${es ? 'Detener' : 'Stop'}</button>
      <button type="button" class="btn btn-sm btn-outline" id="btn-rec-cancel" title="${es ? 'Descartar toma actual' : 'Discard current take'}">${ICONS.trash} ${es ? 'Descartar' : 'Discard'}</button>`;
  box.querySelector('#btn-rec-record')?.addEventListener('click', () => void ctx.toggleRecord());
  box.querySelector('#btn-rec-stop')?.addEventListener('click', () => ctx.stopAndKeep());
  box.querySelector('#btn-rec-cancel')?.addEventListener('click', () => ctx.cancelAndDiscard());
  syncTransportState(ctx);
}

export function setBusy(ctx: RecorderContext, busy: boolean): void {
  ctx.state.backdropEl
    ?.querySelectorAll<HTMLButtonElement>('#btn-rec-enable-mic, #btn-rec-refresh-devices')
    .forEach((b) => {
      b.disabled = busy;
    });
}

export function syncTransportState(ctx: RecorderContext): void {
  if (!ctx.state.backdropEl) return;
  const es = isEs();
  const state: RecorderState = ctx.state.capture.isOpen() ? ctx.state.capture.getState() : 'idle';
  const badge = ctx.state.backdropEl.querySelector('#rec-state-badge');
  if (badge) {
    badge.textContent = ctx.state.isSweepRunning ? (es ? 'BARRIENDO' : 'SWEEPING') : STATE_BADGE[state];
    badge.className = `panel-badge ${state === 'recording' || ctx.state.isSweepRunning ? 'badge-ai-on' : 'badge-muted'}`;
  }
  const dot = ctx.state.backdropEl.querySelector('#rec-state-dot');
  if (dot) {
    dot.className = `nmm-recorder-rec-dot${state === 'recording' || ctx.state.isSweepRunning ? ' is-rec' : ''}${state === 'paused' ? ' is-paused' : ''}`;
  }
  const recBtn = ctx.state.backdropEl.querySelector<HTMLButtonElement>('#btn-rec-record');
  if (recBtn) {
    const isAsSweep =
      ctx.state.operatingMode === 'midi_autosampler' &&
      ctx.state.autoSamplerConfig.mode !== 'live_midi_capture';
    recBtn.disabled = !ctx.state.capture.isOpen() && !isAsSweep;
    if (isAsSweep) {
      recBtn.innerHTML = ctx.state.isSweepRunning
        ? `${ICONS.pause} ${es ? 'PAUSAR BARRIDO' : 'PAUSE SWEEP'}`
        : `${ICONS.record} ${es ? 'INICIAR BARRIDO' : 'START SWEEP'}`;
    } else {
      recBtn.innerHTML =
        state === 'recording'
          ? `${ICONS.pause} ${es ? 'PAUSAR' : 'PAUSE'}`
          : state === 'paused'
            ? `${ICONS.play} ${es ? 'REANUDAR' : 'RESUME'}`
            : `${ICONS.record} REC`;
    }
  }
  const stopBtn = ctx.state.backdropEl.querySelector<HTMLButtonElement>('#btn-rec-stop');
  if (stopBtn) stopBtn.disabled = state !== 'recording' && state !== 'paused' && !ctx.state.isSweepRunning;
  const cancelBtn = ctx.state.backdropEl.querySelector<HTMLButtonElement>('#btn-rec-cancel');
  if (cancelBtn) cancelBtn.disabled = state !== 'recording' && state !== 'paused' && !ctx.state.isSweepRunning;
}
