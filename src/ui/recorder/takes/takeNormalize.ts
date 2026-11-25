// ─────────────────────────────────────────────────────────
// Takes — normalización, DC block y deshacer edición
// ─────────────────────────────────────────────────────────

import { toast } from '../../notify.ts';
import { takeDsp } from '../takeBoundary.ts';
import { pickTake, pushUndoSnapshot, rebuildTakeFromChannels } from './takeCore.ts';
import type { RecorderContext } from '../types.ts';

export function applyNormalizeAndDcBlockToTake(
  ctx: RecorderContext,
  mode: 'peak' | 'rms' = 'peak',
  takeId?: string
): boolean {
  const st = pickTake(ctx, takeId);
  if (!st) return false;
  const dsp = takeDsp(ctx);
  pushUndoSnapshot(st);

  const processed = st.take.samples.map((ch) => {
    const clean = dsp.dcBlock(ch, st.take.sampleRate);
    return mode === 'peak' ? dsp.normalizePeak(clean, -1.0) : dsp.normalizeRms(clean, -16, 24);
  });
  rebuildTakeFromChannels(ctx, st, processed);
  if (st.manifest) {
    ctx.runAutoSamplerPostProcessOnTake(st);
  }
  toast(
    mode === 'peak'
      ? `Normalized peak to -1.0 dBFS + DC Block applied.`
      : `Normalized RMS to -16.0 dBFS + DC Block applied.`,
    'success'
  );
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return true;
}

export function undoTakeEdit(ctx: RecorderContext, takeId?: string): boolean {
  const st = pickTake(ctx, takeId);
  if (!st || st.history.length === 0) return false;
  const prev = st.history.pop()!;
  st.selectionStartFrame = null;
  st.selectionEndFrame = null;
  rebuildTakeFromChannels(ctx, st, prev.samples, prev.sampleRate, prev.noiseProfile);
  toast(`Restored previous state of "${st.name}".`, 'info');
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return true;
}
