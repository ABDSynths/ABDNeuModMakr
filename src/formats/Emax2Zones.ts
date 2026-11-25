// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu Emax / Emax II sample directory and zones
//
// Sample frames are only described here; the intake adapter copies the
// PCM bytes verbatim. No companded 8-bit Emax sample is synthesized.
// ─────────────────────────────────────────────────────────

import {
  CPU_BASE,
  EMAX_PARAM_BYTES,
  EMAX_SAMPLE_RATES_HZ,
  FIRST_MIDI_KEY,
  KEY_ENTRIES,
  MAX_SAMPLE_FRAMES,
  MAX_ZONES_LIMIT,
  PRESET_SLOTS,
  readVoiceBits,
  SAMPLE_DIR_ENTRY_BYTES,
  SAMPLE_DIR_TOP_CPU,
  signedBits,
  VOICE_BYTES,
  type Emax2Detection,
  type Emax2SampleInfo,
  type Emax2Zone,
} from './Emax2Layout.ts';
import { detectEmax2Bank, headerAt, readPresetRecord } from './Emax2Core.ts';

export * from './Emax2Core.ts';

export function readEmax2SampleInfo(detection: Emax2Detection, index: number): Emax2SampleInfo | null {
  if (index < 0 || index >= detection.sampleCount) return null;
  const cpu = SAMPLE_DIR_TOP_CPU - index * SAMPLE_DIR_ENTRY_BYTES;
  if (cpu < detection.lowestSampleDirCpu) return null;
  const offset = detection.bankOffset + cpu - CPU_BASE;
  if (offset + SAMPLE_DIR_ENTRY_BYTES > detection.bankOffset + EMAX_PARAM_BYTES) return null;

  const view = detection.view;
  const startFrame = view.getUint32(offset + 4, true);
  const endFrame = view.getUint32(offset + 8, true);
  const frames = endFrame - startFrame;
  if (frames <= 0 || frames > MAX_SAMPLE_FRAMES) return null;
  const byteOffset = detection.bankOffset + EMAX_PARAM_BYTES + detection.bytesPerFrame * startFrame;
  if (byteOffset + detection.bytesPerFrame * frames > detection.buffer.byteLength) return null;

  const rawLoopStart = view.getUint32(offset + 12, true);
  const rawLoopEnd = view.getUint32(offset + 16, true);
  const rawReleaseStart = view.getUint32(offset + 20, true);
  const rawReleaseEnd = view.getUint32(offset + 24, true);
  const clampFrame = (value: number): number =>
    Math.max(startFrame, Math.min(endFrame, value)) - startFrame;
  const flags = view.getUint8(offset + 28);
  const rateIndex = view.getUint8(offset + 29);

  return {
    index,
    byteOffset,
    startFrame,
    endFrame,
    frames,
    loopStartFrame: clampFrame(rawLoopStart),
    loopEndFrame: clampFrame(rawLoopEnd),
    releaseLoopStartFrame: clampFrame(rawReleaseStart),
    releaseLoopEndFrame: clampFrame(rawReleaseEnd),
    loopEnabled: (flags & 0x01) !== 0,
    loopInRelease: (flags & 0x02) !== 0,
    rateIndex,
    sampleRateHz: rateIndex < EMAX_SAMPLE_RATES_HZ.length ? EMAX_SAMPLE_RATES_HZ[rateIndex] : null,
  };
}

/** Preset key areas -> flat zones. One primary zone per key run, plus a velocity-switched secondary when present. */
export function listEmax2Zones(detection: Emax2Detection): Emax2Zone[] {
  const header = headerAt(detection.view, detection.bankOffset);
  if (!header) throw new Error('Emax2: detection no longer matches the buffer');

  const zones: Emax2Zone[] = [];
  for (let slot = 0; slot < PRESET_SLOTS; slot++) {
    const rec = readPresetRecord(detection.view, detection.bankOffset, slot, detection.sampleCount);
    if (!rec) continue;

    let runValue = -2;
    let runStart = 0;
    for (let k = 0; k <= KEY_ENTRIES; k++) {
      const value = k < KEY_ENTRIES
        ? detection.view.getUint8(rec.recordOffset + 0x24 + k)
        : 0xff;
      if (value === runValue) continue;
      if (runValue >= 0 && runValue < rec.keyAreas && zones.length < MAX_ZONES_LIMIT) {
        const entryOffset = rec.voiceTableOffset + runValue * 4;
        const mode = detection.view.getUint8(entryOffset);
        const primary = detection.view.getUint8(entryOffset + 2);
        const secondary = detection.view.getUint8(entryOffset + 3);
        const hasSecondary =
          (mode & 0x10) !== 0 && secondary !== 0xff && secondary < rec.voiceCount;
        const voices: Array<{ index: number; low: number; high: number }> = [
          { index: primary, low: 1, high: hasSecondary ? 63 : 127 },
        ];
        if (hasSecondary) voices.push({ index: secondary, low: 64, high: 127 });

        for (const voice of voices) {
          if (voice.index >= rec.voiceCount || zones.length >= MAX_ZONES_LIMIT) continue;
          const voiceOffset = rec.voicesOffset + voice.index * VOICE_BYTES;
          const sampleIndex = detection.view.getUint8(voiceOffset + 13);
          const sample = readEmax2SampleInfo(detection, sampleIndex);
          if (!sample) continue;
          const rootKeyValue = detection.view.getUint8(voiceOffset + 12);
          const rawDetune = readVoiceBits(detection.view, voiceOffset, 47, 5);
          const detuneCents = signedBits(rawDetune, 5) * 3;
          const nonTranspose = (detection.view.getUint8(voiceOffset + 23) & 0x80) !== 0;
          const keyLow = FIRST_MIDI_KEY + runStart;
          const keyHigh = FIRST_MIDI_KEY + k - 1;
          const suffix = rec.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'preset';
          zones.push({
            id: `${detection.variant}_p${slot}_k${keyLow}_v${voice.low}_s${sampleIndex}`,
            presetName: rec.name,
            presetSlot: slot,
            keyLow,
            keyHigh,
            rootKey: FIRST_MIDI_KEY + rootKeyValue,
            lowVelocity: voice.low,
            highVelocity: voice.high,
            sampleIndex,
            audioFileName: `emax2_${suffix}_s${sampleIndex}_${sample.sampleRateHz ?? 0}hz.wav`,
            detuneCents,
            nonTranspose,
            loopEnabled: sample.loopEnabled,
            loopStartFrame: sample.loopEnabled ? sample.loopStartFrame : 0,
            loopEndFrame: sample.loopEnabled ? sample.loopEndFrame : 0,
            sampleRateHz: sample.sampleRateHz,
          });
        }
      }
      runValue = value;
      runStart = k;
    }
    if (zones.length >= MAX_ZONES_LIMIT) break;
  }
  return zones;
}

export function describeEmax2Bank(detection: Emax2Detection): string {
  const kind = detection.variant === 'emax2'
    ? 'Emax II (16-bit PCM)'
    : 'Emax (8-bit companded, not bit-exact via this intake)';
  const signature = detection.signatureOffset >= 0
    ? `, EMXP signature @0x${detection.signatureOffset.toString(16)}`
    : '';
  return `${kind} bank @0x${detection.bankOffset.toString(16)}${signature}: ` +
    `${detection.presetCount} preset(s), ${detection.sampleCount} sample(s), ` +
    `${detection.sampleBytesUsed} byte(s) of sample memory used` +
    (detection.hasSamples ? '' : ' [empty bank]') +
    (detection.trimmed ? ' [trimmed image]' : '');
}

export const Emax2Detector = {
  detect: detectEmax2Bank,
  listZones: listEmax2Zones,
  describe: describeEmax2Bank,
} as const;
