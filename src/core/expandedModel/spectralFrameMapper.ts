import type { AxionikSpectralFrame } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { computeDeterministicBarkEnvelopes } from './shapersAndBark.ts';
import { clamp, roundTo } from './types.ts';

export function frameToExpanded(
  amplitudes: Float32Array,
  frequencyOffsets: Float32Array,
  frameSpan: number,
  f0Hz: number,
  ext?: {
    timeSec?: number;
    phases?: Float32Array;
    bandwidths?: Float32Array;
    residualBandsDb?: Float32Array;
    formantEnvelopeDb?: Float32Array;
    spatialQuad?: [number, number, number, number];
    autoDeriveExtensions?: boolean;
  }
): AxionikSpectralFrame {
  const partialCount = amplitudes.length;
  const amps: number[] = new Array<number>(partialCount);
  const offsets: number[] = new Array<number>(partialCount);
  for (let i = 0; i < partialCount; i++) {
    const gap = frameSpan > 0 ? frameSpan : i + 1;
    amps[i] = roundTo(amplitudes[i] ?? 0, 6);
    offsets[i] = roundTo(clamp(frequencyOffsets[i] ?? 0, -0.5 * gap, 0.5 * gap), 4);
  }
  const frame: AxionikSpectralFrame = { amps, offsets };
  if (f0Hz > 0) frame.f0Hz = roundTo(f0Hz, 3);
  if (ext) {
    if (typeof ext.timeSec === 'number' && ext.timeSec >= 0) {
      frame.timeSec = roundTo(ext.timeSec, 4);
    }
    if (ext.phases && ext.phases.length === partialCount) {
      frame.phases = Array.from(ext.phases, (p) => roundTo(p, 4));
    }
    if (ext.bandwidths && ext.bandwidths.length === partialCount) {
      frame.bandwidths = Array.from(ext.bandwidths, (b) => roundTo(clamp(b, 0, 1), 4));
    } else if (ext.autoDeriveExtensions) {
      const gap = Math.max(1, frameSpan > 0 ? frameSpan : 50);
      frame.bandwidths = offsets.map((off, idx) => {
        const detuneRatio = Math.min(1, Math.abs(off) / (0.5 * gap));
        const highAir = (idx / Math.max(1, partialCount - 1)) * 0.25;
        return roundTo(clamp(detuneRatio * 0.65 + highAir, 0, 1), 4);
      });
    }
    if (ext.residualBandsDb && ext.residualBandsDb.length > 0) {
      frame.residualBandsDb = Array.from(ext.residualBandsDb, (v) => roundTo(v, 2));
    }
    if (ext.formantEnvelopeDb && ext.formantEnvelopeDb.length > 0) {
      frame.formantEnvelopeDb = Array.from(ext.formantEnvelopeDb, (v) => roundTo(v, 2));
    }
    if (
      ext.autoDeriveExtensions &&
      (!frame.formantEnvelopeDb || !frame.residualBandsDb)
    ) {
      const derived = computeDeterministicBarkEnvelopes(
        amps,
        offsets,
        f0Hz > 0 ? f0Hz : frameSpan,
        frame.bandwidths ?? new Array<number>(partialCount).fill(0.05)
      );
      if (!frame.formantEnvelopeDb) {
        frame.formantEnvelopeDb = derived.formantEnvelopeDb;
      }
      if (!frame.residualBandsDb) {
        frame.residualBandsDb = derived.residualBandsDb;
      }
    }
    if (ext.spatialQuad && ext.spatialQuad.length === 4) {
      frame.spatialQuad = [
        roundTo(ext.spatialQuad[0], 3),
        roundTo(ext.spatialQuad[1], 3),
        roundTo(ext.spatialQuad[2], 3),
        roundTo(ext.spatialQuad[3], 3),
      ];
    }
  }
  return frame;
}
