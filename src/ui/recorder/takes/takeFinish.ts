// ─────────────────────────────────────────────────────────
// Takes — cierre de toma: manifiesto, clasificación y ruido automático
// ─────────────────────────────────────────────────────────

import type { MidiAutoSampleManifest } from '@abdsynths/shared/contracts/recordingSession';
import type { FinalizedTake } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import { extractManifestFromWavBytes } from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { toast } from '../../notify.ts';
import { mixToMono, normalizeNoiseProfile, toArrayBuffer } from '../recorderUtils.ts';
import { takeDsp } from '../takeBoundary.ts';
import { longestSilenceRange, rebuildTakeFromChannels } from './takeCore.ts';
import type { RecorderContext, SessionTake } from '../types.ts';

export function finishTake(
  ctx: RecorderContext,
  rawTake: FinalizedTake,
  customName?: string,
  explicitManifest?: MidiAutoSampleManifest
): SessionTake {
  const dsp = takeDsp(ctx);
  ctx.state.takeSeq += 1;
  const name = customName || `Take ${String(ctx.state.takeSeq).padStart(2, '0')}`;
  const mono = mixToMono(rawTake);

  // Si el WAV ya trae un manifiesto `atem` incrustado, lo recuperamos
  let manifest = explicitManifest;
  if (!manifest && rawTake.wav && rawTake.wav.byteLength > 44) {
    manifest = extractManifestFromWavBytes(toArrayBuffer(rawTake.wav)) ?? undefined;
  }

  let classification = rawTake.classification;
  let classificationConfidence = rawTake.classificationConfidence;
  if (classification === 'unknown' && mono.length >= 64) {
    const feats = dsp.extractTakeFeatures(mono, rawTake.sampleRate);
    const cls = dsp.classifyTake(feats);
    classification = cls.kind;
    classificationConfidence = cls.confidence;
  }

  let noiseProfile = normalizeNoiseProfile(rawTake.noiseProfile ?? manifest?.noiseProfile);
  let selStart: number | null = null;
  let selEnd: number | null = null;
  let noiseRegionLabel: string | undefined;

  if (mono.length > 0 && ctx.state.autoDetectNoiseOnFinish) {
    const silences = dsp.detectSilenceRanges(mono, rawTake.sampleRate, {
      thresholdDb: ctx.state.silenceThresholdDb,
      minSilenceMs: Math.min(80, ctx.state.minSilenceMs),
    });
    const best = longestSilenceRange(silences);
    if (best) {
      selStart = best.startFrame;
      selEnd = best.endFrame;
      if (!noiseProfile) {
        noiseProfile = dsp.captureNoisePrintFromRegion(mono, rawTake.sampleRate, {
          startFrame: best.startFrame,
          endFrame: best.endFrame,
        });
      }
      noiseRegionLabel = `Auto-Detected Floor (${((best.startFrame / rawTake.sampleRate) * 1000).toFixed(0)}..${((best.endFrame / rawTake.sampleRate) * 1000).toFixed(0)} ms)`;
    } else if (!noiseProfile) {
      const head = Math.min(mono.length, Math.max(1, Math.round(rawTake.sampleRate * 0.25)));
      noiseProfile = dsp.computeNoiseProfile(mono.subarray(0, head), rawTake.sampleRate);
      noiseRegionLabel = `Head Floor (0..${((head / rawTake.sampleRate) * 1000).toFixed(0)} ms)`;
    }
  }

  const enrichedTake: FinalizedTake = {
    ...rawTake,
    classification,
    classificationConfidence,
    ...(noiseProfile ? { noiseProfile } : {}),
  };

  const entry: SessionTake = {
    id: `take-${Date.now()}-${ctx.state.takeSeq}`,
    name,
    take: enrichedTake,
    history: [],
    selectionStartFrame: selStart,
    selectionEndFrame: selEnd,
    noiseRegionLabel,
    ...(manifest ? { manifest } : {}),
  };

  if (ctx.state.autoNormalizeOnFinish && mono.length > 0) {
    const normChannels = entry.take.samples.map((ch) =>
      dsp.normalizePeak(dsp.dcBlock(ch, entry.take.sampleRate), -1.0)
    );
    rebuildTakeFromChannels(ctx, entry, normChannels, entry.take.sampleRate, noiseProfile);
  }

  if (entry.manifest) {
    ctx.runAutoSamplerPostProcessOnTake(entry);
  }

  ctx.state.takes.unshift(entry);
  ctx.state.selectedTakeId = entry.id;

  const clsLabel =
    enrichedTake.classification === 'unknown' ? 'unclassified' : enrichedTake.classification;
  const classPill = ctx.state.backdropEl?.querySelector('#rec-class-pill');
  if (classPill) {
    classPill.textContent = `${clsLabel} ${(enrichedTake.classificationConfidence * 100).toFixed(0)}%`;
  }

  toast(
    `${name} kept: ${enrichedTake.durationSec.toFixed(2)}s, peak ${enrichedTake.peakDbfs.toFixed(1)} dBFS${entry.processedAutoSample ? ` (${entry.processedAutoSample.slicerResult.slices.length} MIDI slices)` : ''}.`,
    'success'
  );
  ctx.renderTakes();
  ctx.renderTakeInspector();
  return entry;
}
