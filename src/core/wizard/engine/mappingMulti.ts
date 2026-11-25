// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: mapeo multipista ('drums' | 'melody')
// Reparte los cortes en rangos contiguos 0..127 sin huecos.
// ─────────────────────────────────────────────────────────

import {
  DEFAULT_SLICER_OPTIONS,
  sliceAudioBuffer,
} from '../../dsp/AudioSlicerEngine.ts';
import { encodePcm16Wav } from '../../dsp/WavDecoder.ts';
import type { ExtendedRegion, Zone } from '../../types.ts';
import type { WizardMappingResult } from './types.ts';

export interface MultiSliceMappingInput {
  pcm: Float32Array;
  sr: number;
  isDrums: boolean;
  autoExtendKeybed: boolean;
  snapZeroCrossing: boolean;
  classicTwoVelocityLayers: boolean;
  velSplit: number;
  baseName: string;
  sensitivity: number;
}

export function buildMultiSliceMapping(input: MultiSliceMappingInput): WizardMappingResult {
  const { pcm, sr, baseName } = input;
  const sliced = sliceAudioBuffer(pcm, sr, {
    ...DEFAULT_SLICER_OPTIONS,
    mode: input.isDrums ? 'drums' : 'chromatic',
    sensitivity: input.sensitivity,
    snapZeroCrossing: input.snapZeroCrossing,
  });
  const valid = sliced.slices.filter((s) => !s.isSilence);
  const finalSlices = valid.length > 0 ? valid : sliced.slices.slice(0, 1);

  const count = finalSlices.length;
  // Build contiguous 0..127 ranges so Classic coverage validation is 100% green
  const spanPerSlice = Math.max(1, Math.floor(128 / Math.max(1, count)));

  const audioBuffers = new Map<string, ArrayBuffer>();
  const classicZones: Zone[] = [];
  const extendedRegions: ExtendedRegion[] = [];

  finalSlices.forEach((sl, idx) => {
    const zoneNum = String(idx + 1).padStart(2, '0');
    const lowKey =
      idx === 0 && input.autoExtendKeybed ? 0 : Math.min(127, idx * spanPerSlice);
    const highKey =
      idx === count - 1 && input.autoExtendKeybed
        ? 127
        : Math.min(127, Math.max(lowKey, (idx + 1) * spanPerSlice - 1));
    const rootKey = Math.max(
      lowKey,
      Math.min(highKey, sl.rootKey ?? Math.round((lowKey + highKey) / 2))
    );

    const hiName = `${baseName}_s${zoneNum}_hi.wav`;
    const loName = `${baseName}_s${zoneNum}_lo.wav`;

    const hiWav = encodePcm16Wav(sl.pcm, sr, { rootKey, lowKey, highKey });
    audioBuffers.set(hiName, hiWav);

    if (input.classicTwoVelocityLayers) {
      const softPcm = new Float32Array(sl.pcm.length);
      for (let i = 0; i < sl.pcm.length; i++) {
        softPcm[i] = sl.pcm[i] * 0.62;
      }
      const loWav = encodePcm16Wav(softPcm, sr, { rootKey, lowKey, highKey });
      audioBuffers.set(loName, loWav);
    }

    classicZones.push({
      id: `zone_wiz_${String(idx + 1).padStart(3, '0')}`,
      lowKey,
      rootKey,
      highKey,
      sampleLow: input.classicTwoVelocityLayers ? loName : hiName,
      sampleHigh: input.classicTwoVelocityLayers ? hiName : null,
      velSplit: input.velSplit,
      detune: 0,
      volume: 0,
      pan: 0,
    });

    extendedRegions.push({
      id: `reg_wiz_${String(idx + 1).padStart(3, '0')}`,
      sampleName: hiName,
      lowKey,
      rootKey,
      highKey,
      lowVel: 1,
      highVel: 127,
      detune: 0,
      volume: 0,
      pan: 0,
      pitchKeytrack: input.isDrums ? 0 : 100,
      trigger: 'attack' as const,
      keyFadeIn: 0,
      keyFadeOut: 0,
      velFadeIn: 0,
      velFadeOut: 0,
      fadeCurve: 'equal-power' as const,
      loopMode: 'no_loop' as const,
      loopStart: 0,
      loopEnd: sl.pcm.length,
      loopCrossfadeMs: 0,
      sampleRate: sr,
      numChannels: 1,
    });
  });

  return { classicZones, extendedRegions, audioBuffers, slices: finalSlices };
}
