// ─────────────────────────────────────────────────────────
// Takes — denoise DSP espectral desde huella de ruido
// ─────────────────────────────────────────────────────────

import { toast } from '../../notify.ts';
import { normalizeNoiseProfile } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { denoiseChannels, pickTake, pushUndoSnapshot, rebuildTakeFromChannels } from './takeCore.ts';
import { syncSelectionNoiseProfile } from './takeNoise.ts';
import type { RecorderContext } from '../types.ts';

export function applyDspDenoiseToTake(ctx: RecorderContext, takeId?: string): boolean {
  const st = pickTake(ctx, takeId);
  if (!st) return false;
  const dsp = takeDsp(ctx);

  syncSelectionNoiseProfile(ctx, st);

  const profile = normalizeNoiseProfile(st.take.noiseProfile);
  if (!profile) {
    toast('Select a noise region or capture a noise print first.', 'warning');
    return false;
  }

  pushUndoSnapshot(st);
  const denoisedChannels = denoiseChannels(
    dsp,
    st.take.samples,
    st.take.sampleRate,
    profile,
    ctx.state.denoiseReductionDb
  );

  rebuildTakeFromChannels(ctx, st, denoisedChannels);
  if (st.manifest) {
    ctx.runAutoSamplerPostProcessOnTake(st);
  }
  toast(
    `Applied DSP Spectral Denoise (-${ctx.state.denoiseReductionDb} dB + 50/60Hz Hum Notch) using ${st.noiseRegionLabel || 'Noise Print'}.`,
    'success'
  );
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return true;
}
