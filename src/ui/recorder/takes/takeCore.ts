// ─────────────────────────────────────────────────────────
// Takes — núcleo compartido: undo, rebuild PCM/WAV, selección y denoise base
// ─────────────────────────────────────────────────────────

import type { NoiseProfile, SilenceRange } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { embedManifestInWavBytes } from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import type { CoreTakeDspBoundary } from '../../../core/CoreService.ts';
import { mixToMono, normalizeNoiseProfile, toArrayBuffer, toDbfs } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import type { RecorderContext, SessionTake } from '../types.ts';

/** Toma por id explícito o, si no se indica, la seleccionada. Null si no existe. */
export function pickTake(ctx: RecorderContext, takeId?: string): SessionTake | null {
  return takeId ? findTakeById(ctx, takeId) : ctx.getSelectedTake();
}

/** Búsqueda estricta por id: nunca cae a la toma seleccionada. Null si no existe. */
export function findTakeById(ctx: RecorderContext, takeId: string): SessionTake | null {
  return ctx.state.takes.find((t) => t.id === takeId) ?? null;
}

/** Rango de silencio mas largo de una lista; en empate gana el primero. */
export function longestSilenceRange(ranges: readonly SilenceRange[]): SilenceRange | null {
  return ranges.reduce<SilenceRange | null>(
    (best, range) =>
      !best || range.endFrame - range.startFrame > best.endFrame - best.startFrame ? range : best,
    null
  );
}

/** DC block + reducción espectral con la huella dada: paso común de los tres denoise. */
export function denoiseChannels(
  dsp: CoreTakeDspBoundary,
  channels: Float32Array[],
  sampleRate: number,
  profile: NoiseProfile,
  reductionDb: number
): Float32Array[] {
  return channels.map((ch) =>
    dsp.reduceNoiseWithProfile(dsp.dcBlock(ch, sampleRate), sampleRate, profile, {
      reductionDb,
      removeHum: true,
    })
  );
}

export function pushUndoSnapshot(st: SessionTake): void {
  st.history.push({
    samples: st.take.samples.map((ch) => new Float32Array(ch)),
    sampleRate: st.take.sampleRate,
    noiseProfile: normalizeNoiseProfile(st.take.noiseProfile),
  });
  if (st.history.length > 10) st.history.shift();
}

export function rebuildTakeFromChannels(
  ctx: RecorderContext,
  st: SessionTake,
  channels: Float32Array[],
  sampleRate = st.take.sampleRate,
  noiseProfile = normalizeNoiseProfile(st.take.noiseProfile)
): void {
  const dsp = takeDsp(ctx);
  const validChannels =
    channels.length > 0 && channels[0].length > 0
      ? channels
      : [new Float32Array(1)];
  let peak = 0;
  for (const ch of validChannels) peak = Math.max(peak, dsp.peakAmplitude(ch));

  const mono = mixToMono({
    ...st.take,
    samples: validChannels,
    sampleRate,
    channels: validChannels.length,
  });
  const feats = dsp.extractTakeFeatures(mono, sampleRate);
  const cls = dsp.classifyTake(feats);

  let wavBytes = dsp.encodeWav16(validChannels, sampleRate);
  if (st.manifest) {
    wavBytes = embedManifestInWavBytes(toArrayBuffer(wavBytes), st.manifest);
  }

  st.take = {
    durationSec: validChannels[0].length / sampleRate,
    sampleRate,
    channels: validChannels.length,
    peakDbfs: toDbfs(peak),
    classification: cls.kind,
    classificationConfidence: cls.confidence,
    ...(noiseProfile ? { noiseProfile } : {}),
    samples: validChannels,
    wav: wavBytes,
  };
}
