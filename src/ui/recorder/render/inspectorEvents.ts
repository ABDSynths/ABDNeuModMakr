import type { RecorderContext, SessionTake } from '../types.ts';

/** Cablea los controles del inspector (modo denoise, normalización y acciones de toma). */
export function bindInspectorEvents(ctx: RecorderContext, container: HTMLElement, st: SessionTake | null): void {
  container.querySelector('#rec-chk-auto-norm')?.addEventListener('change', (e) => {
    ctx.state.autoNormalizeOnFinish = (e.target as HTMLInputElement).checked;
  });
  container.querySelector('#rec-chk-auto-noise')?.addEventListener('change', (e) => {
    ctx.state.autoDetectNoiseOnFinish = (e.target as HTMLInputElement).checked;
    ctx.renderTakeInspector();
  });
  container.querySelector('#sel-rec-denoise-mode')?.addEventListener('change', (e) => {
    const mode = (e.target as HTMLSelectElement).value as 'algorithmic' | 'noise_print' | 'ai';
    if (mode === 'algorithmic' || mode === 'noise_print' || mode === 'ai') {
      ctx.state.denoiseMode = mode;
      ctx.renderTakeInspector();
    }
  });

  container.querySelector('#inp-rec-denoise-db')?.addEventListener('change', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    if (Number.isFinite(val)) {
      ctx.state.denoiseReductionDb = Math.max(3, Math.min(36, val));
      const lbl = container.querySelector('#lbl-rec-denoise-db');
      if (lbl) lbl.textContent = `${ctx.state.denoiseReductionDb} dB`;
    }
  });

  if (!st) return;
  container.querySelector('#btn-rec-play-sel')?.addEventListener('click', () => ctx.auditionSelectedRegion());
  container
    .querySelector('#btn-rec-capture-noise')
    ?.addEventListener('click', () => ctx.captureNoisePrintFromSelection(st.id));
  container
    .querySelector('#btn-rec-algo-denoise')
    ?.addEventListener('click', () => ctx.applyAlgorithmicDenoiseToTake(st.id));
  container
    .querySelector('#btn-rec-dsp-denoise')
    ?.addEventListener('click', () => ctx.applyDspDenoiseToTake(st.id));
  container
    .querySelector('#btn-rec-normalize')
    ?.addEventListener('click', () => ctx.applyNormalizeAndDcBlockToTake('peak', st.id));
  container.querySelector('#btn-rec-ai-enhance')?.addEventListener('click', () => void ctx.applyAiEnhanceToTake(st.id));
  container.querySelector('#btn-rec-undo-take')?.addEventListener('click', () => ctx.undoTakeEdit(st.id));
}
