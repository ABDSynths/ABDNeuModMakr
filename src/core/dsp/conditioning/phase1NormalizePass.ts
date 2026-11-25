import { peakAmplitude } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import type { PipelineChecklistSelection, SampleProcessingFlags } from '../../types.ts';
import { decodeWav, encodePcm16Wav, encodeWavPcm24 } from '../WavDecoder.ts';

function findMaxChannelPeak(channels: Float32Array[]): number {
  let maxPeak = 0;
  for (const ch of channels) {
    const chPk = peakAmplitude(ch);
    if (chPk > maxPeak) maxPeak = chPk;
  }
  return maxPeak;
}

function applyGainAndEncode(
  decoded: ReturnType<typeof decodeWav>,
  gain: number,
  flags: SampleProcessingFlags
): ArrayBuffer {
  const scaledChannels = decoded.channels.map((ch) => {
    const out = new Float32Array(ch.length);
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.max(-1, Math.min(1, ch[i] * gain));
    }
    return out;
  });
  const use24 =
    (decoded.bitsPerSample ?? 16) > 16 ||
    scaledChannels.length > 1 ||
    flags.upsampledMasterWave;
  return use24
    ? encodeWavPcm24(scaledChannels, decoded.sampleRate, decoded.instrument)
    : encodePcm16Wav(scaledChannels[0], decoded.sampleRate, decoded.instrument);
}

export function runPhase1NormalizePass(params: {
  samples: Map<string, ArrayBuffer>;
  checklist: PipelineChecklistSelection;
  isDrum: boolean;
  skipDone: boolean;
  nowIso: string;
  ensureFlags: (name: string) => SampleProcessingFlags;
  onSampleEnhanced?: (sampleName: string, enhancedWav: ArrayBuffer) => void;
}): void {
  const { samples, checklist, isDrum, skipDone, nowIso, ensureFlags, onSampleEnhanced } = params;
  if (!checklist.steps.normalize) return;

  const targetPeakLin = Math.pow(10, -1.0 / 20);

  if (isDrum && checklist.normalizeGroupRelativeForDrums !== false) {
    let maxKitPeak = 0;
    const targets: Array<{ name: string; decoded: ReturnType<typeof decodeWav> }> = [];
    for (const [sName, ab] of samples.entries()) {
      if (sName.endsWith('.mid')) continue;
      const flags = ensureFlags(sName);
      if (skipDone && flags.normalized) continue;
      try {
        const dec = decodeWav(ab);
        if (dec.channels.length > 0) {
          maxKitPeak = Math.max(maxKitPeak, findMaxChannelPeak(dec.channels));
          targets.push({ name: sName, decoded: dec });
        }
      } catch {
        // ignore non-wav
      }
    }
    if (maxKitPeak > 1e-5 && Math.abs(maxKitPeak - targetPeakLin) > 1e-3) {
      const groupGain = targetPeakLin / maxKitPeak;
      for (const t of targets) {
        const flags = ensureFlags(t.name);
        const encoded = applyGainAndEncode(t.decoded, groupGain, flags);
        samples.set(t.name, encoded);
        onSampleEnhanced?.(t.name, encoded);
        flags.normalized = true;
        flags.updatedAt = nowIso;
      }
    }
    return;
  }

  for (const [sName, ab] of Array.from(samples.entries())) {
    if (sName.endsWith('.mid')) continue;
    const flags = ensureFlags(sName);
    if (skipDone && flags.normalized) continue;
    try {
      const dec = decodeWav(ab);
      if (dec.channels.length > 0 && dec.channels[0].length > 0) {
        const maxPeak = findMaxChannelPeak(dec.channels);
        const gain = maxPeak > 1e-5 ? targetPeakLin / maxPeak : 1.0;
        const encoded = applyGainAndEncode(dec, gain, flags);
        samples.set(sName, encoded);
        onSampleEnhanced?.(sName, encoded);
        flags.normalized = true;
        flags.updatedAt = nowIso;
      }
    } catch {
      // ignore
    }
  }
}
