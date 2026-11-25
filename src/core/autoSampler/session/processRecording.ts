// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Recording Clean, Slice & Loop Processing
// ─────────────────────────────────────────────────────────

import type { MidiAutoSampleManifest } from '@abdsynths/shared/contracts/recordingSession';
import { capturePreRollNoiseProfile, dcBlock } from '@abdsynths/shared/dsp/take';
import { reduceNoiseWithProfile } from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import { buildSlicesFromMidiManifest } from '../../dsp/AudioSlicerEngine.ts';
import { computeBatchAutoLoopForZones } from '../../dsp/LoopEditorTools.ts';
import {
  DEFAULT_AUTOSAMPLER_CONFIG,
  toFullNoiseProfile,
  type AutoSamplerConfig,
  type AutoSamplerProcessedOutput,
} from './configTypes.ts';
import { buildZonesAndRegionsFromSlices } from './sliceToZones.ts';

export function processAutoSampledRecording(
  rawMonoPcm: Float32Array,
  manifest: MidiAutoSampleManifest,
  config: Partial<AutoSamplerConfig> = {}
): AutoSamplerProcessedOutput {
  const cfg: AutoSamplerConfig = { ...DEFAULT_AUTOSAMPLER_CONFIG, ...config };
  const sr = Math.max(1, manifest.sampleRate);

  let cleanedMono = dcBlock(rawMonoPcm, sr);
  let noiseProfile = toFullNoiseProfile(manifest.noiseProfile);
  if (!noiseProfile && manifest.events.length > 0 && manifest.events[0].noteOnFrame > sr * 0.2) {
    noiseProfile = toFullNoiseProfile(
      capturePreRollNoiseProfile(
        cleanedMono.subarray(0, manifest.events[0].noteOnFrame),
        sr
      )
    );
  }
  if (cfg.cleanBeforeSlice && noiseProfile) {
    cleanedMono = reduceNoiseWithProfile(cleanedMono, sr, noiseProfile, {
      reductionDb: 12,
      removeHum: true,
    });
  }

  const effectiveLatencySamples =
    manifest.latencySamples && manifest.latencySamples > 0
      ? manifest.latencySamples
      : cfg.calibratedLatencySamples > 0
        ? cfg.calibratedLatencySamples
        : Math.max(0, Math.round((cfg.calibratedLatencyMs / 1000) * sr));

  const effectiveManifest: MidiAutoSampleManifest = {
    ...manifest,
    latencySamples: effectiveLatencySamples,
    ...(noiseProfile ? { noiseProfile } : {}),
    events: manifest.events.map((ev) => {
      if (cfg.drumMap && cfg.drumMap.hits.length > 0) {
        const hit = cfg.drumMap.hits.find((h) => h.midiNote === ev.midiNote);
        if (hit) {
          return {
            ...ev,
            customName: hit.name,
            ...(hit.muteGroup !== undefined ? { muteGroup: hit.muteGroup } : {}),
          };
        }
      }
      return { ...ev };
    }),
  };

  const slicerResult = buildSlicesFromMidiManifest(cleanedMono, sr, effectiveManifest, {
    snapZeroCrossing: true,
    trimTrailingSilence: true,
    autoCompensateAnalogDetune: cfg.autoCompensateAnalogDetune,
    extraLatencyOffsetMs: cfg.extraLatencyOffsetMs,
  });

  const isDrum = effectiveManifest.mode === 'drum_map' || Boolean(cfg.drumMap?.hits.length);
  if (cfg.autoLoopSustained && !isDrum && slicerResult.slices.length > 0) {
    const loopInputs = slicerResult.slices.map((sl) => ({
      id: sl.id,
      sampleName: sl.label,
      monoPcm: sl.pcm,
      sampleRate: sr,
      sustainEndFrame: sl.noteOffOffsetFrame,
    }));
    const loops = computeBatchAutoLoopForZones(loopInputs);
    const loopById = new Map(loops.map((l) => [l.id, l]));

    for (let i = 0; i < slicerResult.slices.length; i++) {
      const sl = slicerResult.slices[i];
      const lp = loopById.get(sl.id);
      if (lp && lp.loopEnd > lp.loopStart + 32) {
        sl.loopStartFrame = lp.loopStart;
        sl.loopEndFrame = lp.loopEnd;
        if (effectiveManifest.events[i]) {
          effectiveManifest.events[i].loopStartFrame = lp.loopStart;
          effectiveManifest.events[i].loopEndFrame = lp.loopEnd;
        }
      }
    }
  }

  const { audioBuffers, extendedRegions, classicZones } = buildZonesAndRegionsFromSlices(
    slicerResult.slices,
    sr,
    isDrum
  );

  return {
    manifest: effectiveManifest,
    cleanedMonoPcm: cleanedMono,
    slicerResult,
    classicZones,
    extendedRegions,
    audioBuffers,
  };
}
