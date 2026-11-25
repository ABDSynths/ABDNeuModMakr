// ─────────────────────────────────────────────────────────
// Takes — denoise algorítmico (suelo automático + DC block + notch de red)
// ─────────────────────────────────────────────────────────

import { toast } from '../../notify.ts';
import { mixToMono, normalizeNoiseProfile } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { denoiseChannels, pickTake, pushUndoSnapshot, rebuildTakeFromChannels } from './takeCore.ts';
import type { RecorderContext } from '../types.ts';

/**
 * Estima automáticamente el suelo estacionario del take encontrando la ventana
 * de menor energía (sin depender de huella previa) y aplica DC Block + puerta
 * espectral multibanda + notch de red 50/60 Hz.
 */
export function applyAlgorithmicDenoiseToTake(ctx: RecorderContext, takeId?: string): boolean {
  const st = pickTake(ctx, takeId);
  if (!st) return false;
  const mono = mixToMono(st.take);
  if (mono.length === 0) return false;
  const dsp = takeDsp(ctx);

  const sr = st.take.sampleRate;
  const winFrames = Math.min(mono.length, Math.max(256, Math.round(sr * 0.12)));
  const hopFrames = Math.max(128, Math.floor(winFrames / 2));
  let minRms = Infinity;
  let bestStart = 0;

  for (let start = 0; start + winFrames <= mono.length; start += hopFrames) {
    let sumSq = 0;
    for (let i = start; i < start + winFrames; i++) {
      const v = mono[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / winFrames);
    if (rms < minRms) {
      minRms = rms;
      bestStart = start;
    }
  }

  const algoProfile = dsp.computeNoiseProfile(
    mono.subarray(bestStart, Math.min(mono.length, bestStart + winFrames)),
    sr
  );

  pushUndoSnapshot(st);
  const denoisedChannels = denoiseChannels(
    dsp,
    st.take.samples,
    sr,
    algoProfile,
    ctx.state.denoiseReductionDb
  );

  rebuildTakeFromChannels(ctx, st, denoisedChannels, sr, normalizeNoiseProfile(st.take.noiseProfile));
  if (st.manifest) {
    ctx.runAutoSamplerPostProcessOnTake(st);
  }
  toast(
    `Applied Algorithmic Denoise (-${ctx.state.denoiseReductionDb} dB + DC Block + 50/60Hz Hum Notch, floor ${algoProfile.levelDbfs.toFixed(1)} dBFS).`,
    'success'
  );
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return true;
}
