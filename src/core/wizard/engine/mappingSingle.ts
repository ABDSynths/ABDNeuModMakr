// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: mapeo de nota única ('single')
// ─────────────────────────────────────────────────────────

import { peakAmplitude, rmsDbfs } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { snapFrameToNearestZeroCrossing } from '../../dsp/LoopEditorTools.ts';
import { encodePcm16Wav } from '../../dsp/WavDecoder.ts';
import { midiToNoteName } from '../../../ui/ZoneRibbon.ts';
import { linearToDbfs } from './levels.ts';
import type { WizardMappingResult } from './types.ts';

export interface SingleRegionMappingInput {
  pcm: Float32Array;
  sr: number;
  rootKey: number;
  autoExtendKeybed: boolean;
  snapZeroCrossing: boolean;
  classicTwoVelocityLayers: boolean;
  velSplit: number;
  baseName: string;
  detune: number;
  hasRootOverride: boolean;
  detectedF0Hz: number;
}

/**
 * 1 zona sostenida en todo el teclado 0..127 con nota raíz detectada o corregida
 * y 2 capas de velocidad Classic (soft -4.5 dB + full) listas para NASAnalysis.
 */
export function buildSingleRegionMapping(input: SingleRegionMappingInput): WizardMappingResult {
  const { pcm, sr, rootKey, baseName } = input;
  const lowKey = input.autoExtendKeybed ? 0 : rootKey;
  const highKey = input.autoExtendKeybed ? 127 : rootKey;

  let slicePcm = pcm;
  if (input.snapZeroCrossing && pcm.length > 64) {
    const s0 = snapFrameToNearestZeroCrossing(pcm, 0, 128);
    const s1 = snapFrameToNearestZeroCrossing(pcm, pcm.length - 1, 128);
    if (s1 > s0 + 32) {
      slicePcm = pcm.subarray(s0, s1);
    }
  }

  const highSampleName = `${baseName}_root${rootKey}_hi.wav`;
  const lowSampleName = `${baseName}_root${rootKey}_lo.wav`;
  const audioBuffers = new Map<string, ArrayBuffer>();

  const highWav = encodePcm16Wav(slicePcm, sr, { rootKey, lowKey, highKey });
  audioBuffers.set(highSampleName, highWav);

  if (input.classicTwoVelocityLayers) {
    // Soft velocity layer (-4.5 dB gentle dynamic shading for 2-layer Classic default)
    const softPcm = new Float32Array(slicePcm.length);
    const softGain = 0.6;
    for (let i = 0; i < slicePcm.length; i++) {
      softPcm[i] = slicePcm[i] * softGain;
    }
    const lowWav = encodePcm16Wav(softPcm, sr, { rootKey, lowKey, highKey });
    audioBuffers.set(lowSampleName, lowWav);
  }

  const classicZones = [
    {
      id: 'zone_wiz_001',
      lowKey,
      rootKey,
      highKey,
      sampleLow: input.classicTwoVelocityLayers ? lowSampleName : highSampleName,
      sampleHigh: input.classicTwoVelocityLayers ? highSampleName : null,
      velSplit: input.velSplit,
      detune: input.detune,
      volume: 0,
      pan: 0,
    },
  ];

  const baseRegion = {
    lowKey,
    rootKey,
    highKey,
    detune: input.detune,
    volume: 0,
    pan: 0,
    pitchKeytrack: 100,
    trigger: 'attack' as const,
    keyFadeIn: 0,
    keyFadeOut: 0,
    velFadeIn: 0,
    velFadeOut: 0,
    fadeCurve: 'equal-power' as const,
    loopMode: 'no_loop' as const,
    loopStart: 0,
    loopEnd: slicePcm.length,
    loopCrossfadeMs: 0,
    sampleRate: sr,
    numChannels: 1,
  };

  const extendedRegions = input.classicTwoVelocityLayers
    ? [
        {
          ...baseRegion,
          id: 'reg_wiz_001_lo',
          sampleName: lowSampleName,
          lowVel: 1,
          highVel: input.velSplit - 1,
        },
        {
          ...baseRegion,
          id: 'reg_wiz_001_hi',
          sampleName: highSampleName,
          lowVel: input.velSplit,
          highVel: 127,
        },
      ]
    : [
        {
          ...baseRegion,
          id: 'reg_wiz_001',
          sampleName: highSampleName,
          lowVel: 1,
          highVel: 127,
        },
      ];

  const slices = [
    {
      id: 'slice_1',
      index: 1,
      startFrame: 0,
      endFrame: slicePcm.length,
      startSec: 0,
      endSec: slicePcm.length / sr,
      durationSec: slicePcm.length / sr,
      rmsDb: rmsDbfs(slicePcm),
      peakDb: linearToDbfs(peakAmplitude(slicePcm)),
      isSilence: false,
      f0Hz: input.detectedF0Hz,
      rootKey,
      lowKey,
      highKey,
      lowVel: 1,
      highVel: 127,
      label: `Nota raíz ${rootKey} (${midiToNoteName(rootKey)})${input.hasRootOverride ? ' [Ajustada]' : ''} · ${input.detectedF0Hz.toFixed(1)} Hz`,
      category: 'chromatic' as const,
      pcm: slicePcm,
    },
  ];

  return { classicZones, extendedRegions, audioBuffers, slices };
}
