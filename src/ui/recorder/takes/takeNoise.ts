// ─────────────────────────────────────────────────────────
// Takes — captura de huella de ruido desde la selección
// ─────────────────────────────────────────────────────────

import type { NoiseProfile } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { toast } from '../../notify.ts';
import { mixToMono } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { longestSilenceRange, pickTake } from './takeCore.ts';
import type { RecorderContext, SessionTake } from '../types.ts';

/**
 * Huella de ruido del denoise: toma la selección si es válida (>16 frames) o,
 * si el take aún no tiene huella, la captura del tramo más silencioso.
 */
export function syncSelectionNoiseProfile(ctx: RecorderContext, st: SessionTake): void {
  const start = st.selectionStartFrame;
  const end = st.selectionEndFrame;
  if (start !== null && end !== null && end > start + 16) {
    st.take.noiseProfile = takeDsp(ctx).captureNoisePrintFromRegion(mixToMono(st.take), st.take.sampleRate, {
      startFrame: start,
      endFrame: end,
    });
    const sMs = ((start / st.take.sampleRate) * 1000).toFixed(0);
    const eMs = ((end / st.take.sampleRate) * 1000).toFixed(0);
    st.noiseRegionLabel = `Selection (${sMs}..${eMs} ms)`;
  } else if (!st.take.noiseProfile) {
    captureNoisePrintFromSelection(ctx, st.id);
  }
}

export function captureNoisePrintFromSelection(
  ctx: RecorderContext,
  takeId?: string
): NoiseProfile | null {
  const st = pickTake(ctx, takeId);
  if (!st) return null;
  const mono = mixToMono(st.take);
  if (mono.length === 0) return null;
  const dsp = takeDsp(ctx);

  let start = st.selectionStartFrame ?? 0;
  let end = st.selectionEndFrame ?? 0;
  if (end <= start) {
    const silences = dsp.detectSilenceRanges(mono, st.take.sampleRate, {
      thresholdDb: ctx.state.silenceThresholdDb,
      minSilenceMs: Math.min(80, ctx.state.minSilenceMs),
    });
    const best = longestSilenceRange(silences);
    if (best) {
      start = best.startFrame;
      end = best.endFrame;
    } else {
      start = 0;
      end = Math.min(mono.length, Math.max(1, Math.round(st.take.sampleRate * 0.25)));
    }
    st.selectionStartFrame = start;
    st.selectionEndFrame = end;
  }

  const profile = dsp.captureNoisePrintFromRegion(mono, st.take.sampleRate, {
    startFrame: start,
    endFrame: end,
  });
  st.take = {
    ...st.take,
    noiseProfile: profile,
  };
  const startMs = ((start / st.take.sampleRate) * 1000).toFixed(0);
  const endMs = ((end / st.take.sampleRate) * 1000).toFixed(0);
  st.noiseRegionLabel = `Region ${startMs}..${endMs} ms`;

  toast(
    `Noise print captured (${st.noiseRegionLabel}): ${profile.levelDbfs.toFixed(1)} dBFS, Hum 50Hz ${profile.hum50HzDb.toFixed(1)} dB`,
    'success'
  );
  ctx.renderTakeInspector();
  return profile;
}
