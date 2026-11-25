// ─────────────────────────────────────────────────────────
// Takes — recorte de silencio inicial y final
// ─────────────────────────────────────────────────────────

import { toast } from '../../notify.ts';
import { mixToMono } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { pickTake, pushUndoSnapshot, rebuildTakeFromChannels } from './takeCore.ts';
import type { RecorderContext } from '../types.ts';

export function applyTrimSilenceToTake(ctx: RecorderContext, takeId?: string): boolean {
  const st = pickTake(ctx, takeId);
  if (!st) return false;
  const mono = mixToMono(st.take);
  if (mono.length === 0) return false;
  const dsp = takeDsp(ctx);

  const { leadingMs, trailingMs } = dsp.trimSilence(mono, st.take.sampleRate, {
    thresholdDb: ctx.state.silenceThresholdDb,
    minSilenceMs: ctx.state.minSilenceMs,
  });
  const leadFrames = Math.min(
    mono.length,
    Math.round((leadingMs / 1000) * st.take.sampleRate)
  );
  const trailFrames = Math.min(
    mono.length - leadFrames,
    Math.round((trailingMs / 1000) * st.take.sampleRate)
  );
  const endFrame = mono.length - trailFrames;

  if (leadFrames === 0 && trailFrames === 0) {
    toast('No leading or trailing silence below threshold to trim.', 'info');
    return false;
  }
  if (endFrame <= leadFrames) {
    toast('Entire take is below the silence threshold; adjust threshold dB.', 'warning');
    return false;
  }

  if (!st.take.noiseProfile && leadFrames > 64) {
    st.take.noiseProfile = dsp.captureNoisePrintFromRegion(mono, st.take.sampleRate, {
      startFrame: 0,
      endFrame: leadFrames,
    });
    st.noiseRegionLabel = `Trimmed Lead (0..${leadingMs.toFixed(0)} ms)`;
  }

  pushUndoSnapshot(st);
  const trimmedChannels = st.take.samples.map((ch) => ch.slice(leadFrames, endFrame));
  st.selectionStartFrame = null;
  st.selectionEndFrame = null;
  rebuildTakeFromChannels(ctx, st, trimmedChannels);

  toast(
    `Trimmed silence: -${leadingMs.toFixed(0)} ms lead, -${trailingMs.toFixed(0)} ms tail.`,
    'success'
  );
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return true;
}
