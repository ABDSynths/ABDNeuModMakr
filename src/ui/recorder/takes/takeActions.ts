// ─────────────────────────────────────────────────────────
// Takes — selección, audición, chopper, inyección y descarga
// ─────────────────────────────────────────────────────────

import { downloadBlob } from '../../download.ts';
import { mixToMono, toArrayBuffer } from '../recorderUtils.ts';
import { findTakeById } from './takeCore.ts';
import type { RecorderContext } from '../types.ts';

export function selectTake(ctx: RecorderContext, id: string): void {
  if (ctx.state.selectedTakeId === id) return;
  ctx.state.selectedTakeId = id;
  const found = ctx.getSelectedTake();
  if (found?.manifest) {
    ctx.state.activeSchedule = found.manifest.events.map((ev) => ({ ...ev }));
  }
  ctx.renderTakes();
  ctx.renderTakeInspector();
  if (ctx.state.operatingMode === 'midi_autosampler') {
    ctx.renderAutoSamplerGrid();
  }
}

export function auditionTake(ctx: RecorderContext, id: string): void {
  const found = findTakeById(ctx, id);
  if (!found || !ctx.state.context.onAuditionPcm) return;
  ctx.state.selectedTakeId = id;
  ctx.state.context.onAuditionPcm(mixToMono(found.take), found.take.sampleRate);
  ctx.renderTakes();
  ctx.renderTakeInspector();
}

export function auditionSelectedRegion(ctx: RecorderContext): void {
  const st = ctx.getSelectedTake();
  if (!st || !ctx.state.context.onAuditionPcm) return;
  const mono = mixToMono(st.take);
  if (
    st.selectionStartFrame !== null &&
    st.selectionEndFrame !== null &&
    st.selectionEndFrame > st.selectionStartFrame
  ) {
    ctx.state.context.onAuditionPcm(
      mono.subarray(st.selectionStartFrame, st.selectionEndFrame),
      st.take.sampleRate
    );
  } else {
    ctx.state.context.onAuditionPcm(mono, st.take.sampleRate);
  }
}

export function sendTakeToChopper(ctx: RecorderContext, id: string): void {
  const found = findTakeById(ctx, id);
  if (!found || !ctx.state.context.onSendToChopper) return;
  if (found.manifest) {
    ctx.runAutoSamplerPostProcessOnTake(found);
  }
  ctx.state.context.onSendToChopper(toArrayBuffer(found.take.wav), `${found.name}.wav`);
}

export function injectTakeIntoSession(ctx: RecorderContext, id: string): void {
  const found = findTakeById(ctx, id);
  if (!found) return;
  if (found.manifest && ctx.state.context.onInjectAutoSampledInstrument) {
    const processed = found.processedAutoSample ?? ctx.runAutoSamplerPostProcessOnTake(found);
    if (processed && processed.extendedRegions.length > 0) {
      ctx.state.context.onInjectAutoSampledInstrument({
        classicZones: processed.classicZones,
        extendedRegions: processed.extendedRegions,
        audioBuffers: processed.audioBuffers,
        modelName: found.manifest.name,
      });
      return;
    }
  }
  if (!ctx.state.context.onInjectTakeIntoSession) return;
  ctx.state.context.onInjectTakeIntoSession(toArrayBuffer(found.take.wav), `${found.name}.wav`);
}

export function downloadTake(ctx: RecorderContext, id: string): void {
  const found = findTakeById(ctx, id);
  if (!found) return;
  downloadBlob(new Blob([found.take.wav.slice(0)], { type: 'audio/wav' }), `${found.name}.wav`);
}

export function deleteTake(ctx: RecorderContext, id: string): void {
  ctx.state.takes = ctx.state.takes.filter((t) => t.id !== id);
  if (ctx.state.selectedTakeId === id) {
    ctx.state.selectedTakeId = ctx.state.takes[0]?.id ?? null;
  }
  ctx.renderTakes();
  ctx.renderTakeInspector();
}
