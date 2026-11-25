import type {
  AxionikSpectralFrame,
  AxionikSpectralLayer,
  AxionikSpectralModel,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { BARK_BAND_EDGES_HZ } from './shapersAndBark.ts';
import { frameToExpanded } from './spectralFrameMapper.ts';
import { roundTo, type ExpandedSpectralSource } from './types.ts';

export function buildSpectralModel(
  spectral: ExpandedSpectralSource,
  pitchTrackHz?: number[],
  formantProfileSt?: number[],
  populateAdvanced = false
): AxionikSpectralModel {
  const frameCount = Math.max(1, Math.floor(spectral.frameCount));
  const rootAmps = spectral.ampsOf(0);
  const partialCount = rootAmps.length;
  if (partialCount < 1) {
    throw new Error('expandedModelWriter: spectral source has no partials');
  }
  const frames: AxionikSpectralFrame[] = [];
  for (let f = 0; f < frameCount; f++) {
    const hasCustomExt =
      populateAdvanced ||
      spectral.timeSecAt !== undefined ||
      spectral.phasesOf !== undefined ||
      spectral.bandwidthsOf !== undefined ||
      spectral.residualBandsOf !== undefined ||
      spectral.formantEnvelopeOf !== undefined ||
      spectral.spatialQuadOf !== undefined;
    frames.push(
      frameToExpanded(
        spectral.ampsOf(f),
        spectral.offsetsOf(f),
        spectral.frameSpanHz,
        f === 0 ? 0 : spectral.f0At(f),
        hasCustomExt
          ? {
              timeSec:
                spectral.timeSecAt?.(f) ??
                (populateAdvanced ? roundTo(f * 0.04, 4) : undefined),
              phases:
                spectral.phasesOf?.(f) ??
                (populateAdvanced && f <= 1 ? new Float32Array(partialCount) : undefined),
              bandwidths: spectral.bandwidthsOf?.(f),
              residualBandsDb: spectral.residualBandsOf?.(f),
              formantEnvelopeDb: spectral.formantEnvelopeOf?.(f),
              spatialQuad: spectral.spatialQuadOf?.(f),
              autoDeriveExtensions: populateAdvanced,
            }
          : undefined
      )
    );
  }
  const model: AxionikSpectralModel = {
    partialCount,
    frameCount,
    frames,
  };
  if (
    populateAdvanced ||
    frames.some(
      (fr) => fr.formantEnvelopeDb !== undefined || fr.residualBandsDb !== undefined
    )
  ) {
    model.barkBandCount = BARK_BAND_EDGES_HZ.length;
  }
  if (spectral.frameSpanHz > 0) {
    model.frameSpanHz = roundTo(spectral.frameSpanHz, 3);
  }
  if (spectral.gridFixed) model.gridFixed = true;
  if (spectral.isLayered()) {
    const layers: AxionikSpectralLayer[] = [];
    for (let l = 0; l < spectral.layerCount; l++) {
      const numFrames = spectral.numFramesOf(l);
      const layerFrames: AxionikSpectralFrame[] = [];
      const frameWeights: number[] = [];
      for (let f = 0; f < numFrames; f++) {
        layerFrames.push(
          frameToExpanded(
            spectral.ampsOfLayer(l, f),
            spectral.offsetsOfLayer(l, f),
            spectral.frameSpanHz,
            l === 0 && f === 0 ? 0 : spectral.f0AtLayer(l, f)
          )
        );
        frameWeights.push(roundTo(spectral.frameWeightAt(l, f), 5));
      }
      const layerObj: AxionikSpectralLayer = {
        name: spectral.layerNameAt(l),
        weight: roundTo(spectral.layerWeightAt(l), 4),
        frames: layerFrames,
        frameWeights,
      };
      const layerQuad = spectral.layerSpatialQuadAt?.(l);
      if (layerQuad && layerQuad.length === 4) {
        layerObj.spatialQuad = [
          roundTo(layerQuad[0], 3),
          roundTo(layerQuad[1], 3),
          roundTo(layerQuad[2], 3),
          roundTo(layerQuad[3], 3),
        ];
      } else if (populateAdvanced) {
        layerObj.spatialQuad =
          l === 0 ? [0.85, 0.85, 0.25, 0.25] : [0.4, 0.4, 0.9, 0.9];
      }
      layers.push(layerObj);
    }
    model.layers = layers;
  }
  if (pitchTrackHz && pitchTrackHz.length > 0) {
    model.pitchTrackHz = pitchTrackHz.map((v) => roundTo(v, 3));
  }
  if (formantProfileSt && formantProfileSt.length > 0) {
    model.formantProfileSt = formantProfileSt.map((v) => roundTo(v, 3));
  }
  return model;
}
