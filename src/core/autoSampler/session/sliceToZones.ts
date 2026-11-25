// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Slices to Classic Zones & Extended Regions
// ─────────────────────────────────────────────────────────

import type { DetectedSlice } from '../../dsp/AudioSlicerEngine.ts';
import { encodePcm16Wav } from '../../dsp/WavDecoder.ts';
import type { ExtendedRegion, MidiNote, Zone } from '../../types.ts';

export function buildZonesAndRegionsFromSlices(
  slices: DetectedSlice[],
  sr: number,
  isDrum: boolean
): {
  audioBuffers: Map<string, ArrayBuffer>;
  extendedRegions: ExtendedRegion[];
  classicZones: Zone[];
} {
  const audioBuffers = new Map<string, ArrayBuffer>();
  const extendedRegions: ExtendedRegion[] = [];

  for (let i = 0; i < slices.length; i++) {
    const sl: DetectedSlice = slices[i];
    const safeTag = sl.label
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);
    const sampleName = `AS_${String(i + 1).padStart(2, '0')}_${safeTag || `N${sl.rootKey}`}.wav`;
    const wavBuf = encodePcm16Wav(sl.pcm, sr);
    audioBuffers.set(sampleName, wavBuf);

    const hasLoop =
      sl.loopStartFrame !== undefined &&
      sl.loopEndFrame !== undefined &&
      sl.loopEndFrame > sl.loopStartFrame;

    extendedRegions.push({
      id: `as_reg_${i + 1}`,
      sampleName,
      rootKey: sl.rootKey as MidiNote,
      lowKey: sl.lowKey as MidiNote,
      highKey: sl.highKey as MidiNote,
      lowVel: sl.lowVel,
      highVel: sl.highVel,
      detune: sl.detuneCents ?? 0,
      volume: 0,
      pan: 0,
      pitchKeytrack: isDrum ? 0 : 100,
      trigger: 'attack',
      keyFadeIn: 0,
      keyFadeOut: 0,
      velFadeIn: 0,
      velFadeOut: 0,
      fadeCurve: 'equal-power',
      loopMode: hasLoop ? 'loop_continuous' : 'no_loop',
      loopStart: sl.loopStartFrame ?? 0,
      loopEnd: sl.loopEndFrame ?? sl.pcm.length,
      loopCrossfadeMs: 0,
      sampleRate: sr,
      numChannels: 1,
      ...(sl.muteGroup !== undefined ? { muteGroup: sl.muteGroup } : {}),
      ...(sl.roundRobinIndex !== undefined && sl.roundRobinIndex > 0
        ? {
            playLogic: 'round_robin',
            seqPosition: sl.roundRobinIndex + 1,
          }
        : {}),
    });
  }

  const zonesByNote = new Map<number, ExtendedRegion[]>();
  for (const reg of extendedRegions) {
    const list = zonesByNote.get(reg.rootKey) ?? [];
    list.push(reg);
    zonesByNote.set(reg.rootKey, list);
  }

  const classicZones: Zone[] = [];
  let zoneIdCounter = 1;
  for (const [, regs] of zonesByNote) {
    const sortedByVel = [...regs].sort((a, b) => a.lowVel - b.lowVel);
    const lowReg = sortedByVel[0];
    const highReg = sortedByVel.length > 1 ? sortedByVel[sortedByVel.length - 1] : null;

    classicZones.push({
      id: String(zoneIdCounter++),
      rootKey: lowReg.rootKey,
      lowKey: lowReg.lowKey,
      highKey: lowReg.highKey,
      velSplit: 64,
      sampleLow: lowReg.sampleName,
      sampleHigh: highReg ? highReg.sampleName : null,
      detune: lowReg.detune,
      volume: 0,
      pan: 0,
    });
  }

  return { audioBuffers, extendedRegions, classicZones };
}
