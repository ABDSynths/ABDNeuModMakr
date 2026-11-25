import { createModalFocusTrap } from '../../modalFocusTrap.ts';
import type { RecorderContext, RecorderOperatingMode } from '../types.ts';

/** Abre la ventana (o enfoca la ya abierta), monta el focus trap y arranca medidores. */
export function openRecorder(ctx: RecorderContext, initialMode?: RecorderOperatingMode): void {
  if (initialMode) {
    ctx.state.operatingMode = initialMode;
  }
  if (ctx.state.backdropEl) {
    ctx.state.backdropEl.querySelector<HTMLElement>('.nmm-modal-window')?.focus?.();
    return;
  }
  const backdropEl = document.createElement('div');
  backdropEl.className = 'nmm-modal-backdrop nmm-recorder-backdrop';
  ctx.state.backdropEl = backdropEl;
  document.body.appendChild(backdropEl);
  backdropEl.addEventListener('click', (e) => {
    if (e.target === backdropEl) void ctx.close();
  });
  ctx.state.focusTrap = createModalFocusTrap(backdropEl, {
    onEscape: () => void ctx.close(),
  });
  ctx.state.focusTrap.activate();
  ctx.render();
  void ctx.refreshDevices();
  if (ctx.state.operatingMode === 'midi_autosampler') {
    void ctx.refreshMidiPorts();
  }
  ctx.startMeterLoop();
}

/** Cierra la ventana rescatando una grabación en curso y liberando captura y MIDI. */
export async function closeRecorder(ctx: RecorderContext): Promise<void> {
  if (!ctx.state.backdropEl) return;
  ctx.state.sweepAbortRequested = true;
  ctx.state.midi.sendAllNotesOff();
  ctx.state.liveMidiUnsub?.();
  ctx.state.liveMidiUnsub = null;
  cancelAnimationFrame(ctx.state.rafId);
  ctx.state.rafId = 0;
  ctx.state.context.onStopAudition?.();
  try {
    const engine = ctx.state.capture.isOpen() ? await ctx.state.capture.open() : null;
    if (engine && (engine.getState() === 'recording' || engine.getState() === 'paused')) {
      ctx.finishTake(engine.stopRecording());
    }
  } catch {
    // Si el motor no está disponible, no hay take que rescatar.
  }
  await ctx.state.capture.close().catch(() => undefined);
  ctx.state.focusTrap?.deactivate();
  ctx.state.focusTrap = null;
  ctx.state.backdropEl.remove();
  ctx.state.backdropEl = null;
}
