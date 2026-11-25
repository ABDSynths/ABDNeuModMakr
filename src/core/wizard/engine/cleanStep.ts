// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: Paso 2 (Limpiar)
//
// 1. Bloqueo DC (`dcBlock`)
// 2. Estimación de huella de ruido (`computeNoiseProfile`)
// 3. Reducción de ruido DSP (`reduceNoiseWithProfile`)
// 4. Recorte de silencios con ajuste exacto al cruce por cero
// 5. Normalización de pico (`normalizePeak`)
// ─────────────────────────────────────────────────────────

import {
  computeNoiseProfile,
  dcBlock,
  detectSilenceRanges,
  normalizePeak,
  peakAmplitude,
  rmsDbfs,
} from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { reduceNoiseWithProfile } from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import { snapFrameToNearestZeroCrossing } from '../../dsp/LoopEditorTools.ts';
import { MUSICIAN_WIZARD_DEFAULTS } from './defaults.ts';
import { linearToDbfs } from './levels.ts';
import type { WizardCleanOptions, WizardCleanResult } from './types.ts';

export function runWizardCleanStep(
  rawPcm: Float32Array,
  sampleRate: number,
  options: WizardCleanOptions = {}
): WizardCleanResult {
  const sr = Math.max(8000, Math.round(sampleRate || 44100));
  const opts = {
    trimSilence: options.trimSilence ?? MUSICIAN_WIZARD_DEFAULTS.trimSilence,
    snapZeroCrossing: options.snapZeroCrossing ?? MUSICIAN_WIZARD_DEFAULTS.snapZeroCrossing,
    dcBlock: options.dcBlock ?? MUSICIAN_WIZARD_DEFAULTS.dcBlock,
    applyNoisePrintDsp: options.applyNoisePrintDsp ?? MUSICIAN_WIZARD_DEFAULTS.applyNoisePrintDsp,
    normalizePeak: options.normalizePeak ?? MUSICIAN_WIZARD_DEFAULTS.normalizePeak,
    normalizeTargetDbfs:
      options.normalizeTargetDbfs ?? MUSICIAN_WIZARD_DEFAULTS.normalizeTargetDbfs,
    silenceThresholdDb: options.silenceThresholdDb ?? -46,
  };

  const durationBeforeSec = rawPcm.length / sr;
  const peakBeforeDbfs = linearToDbfs(peakAmplitude(rawPcm));

  if (rawPcm.length === 0) {
    return {
      cleanedPcm: new Float32Array(0),
      sampleRate: sr,
      noiseProfile: {
        levelDbfs: -Infinity,
        spectrumBands: [],
        hum50HzDb: -Infinity,
        hum60HzDb: -Infinity,
      },
      leadingTrimmedMs: 0,
      trailingTrimmedMs: 0,
      startFrameSnapped: 0,
      endFrameSnapped: 0,
      peakBeforeDbfs: -Infinity,
      peakAfterDbfs: -Infinity,
      rmsAfterDbfs: -Infinity,
      durationBeforeSec: 0,
      durationAfterSec: 0,
    };
  }

  let working: Float32Array = new Float32Array(rawPcm);

  // 1. DC Block
  if (opts.dcBlock) {
    working = dcBlock(working, sr);
  }

  // 2. Detect silence ranges and compute Noise Print from quietest segment (or first 150ms)
  const silenceRanges = detectSilenceRanges(working, sr, {
    thresholdDb: opts.silenceThresholdDb,
    minSilenceMs: 60,
    hangoverMs: 30,
  });

  let noiseSegment: Float32Array;
  if (silenceRanges.length > 0) {
    const firstRange = silenceRanges[0];
    noiseSegment = working.subarray(
      firstRange.startFrame,
      Math.max(firstRange.startFrame + 64, firstRange.endFrame)
    );
  } else {
    const headFrames = Math.min(working.length, Math.max(64, Math.round(sr * 0.12)));
    noiseSegment = working.subarray(0, headFrames);
  }
  const noiseProfile = computeNoiseProfile(noiseSegment, sr);

  // 3. Apply spectral noise reduction if requested and noise floor is measurable
  if (
    opts.applyNoisePrintDsp &&
    Number.isFinite(noiseProfile.levelDbfs) &&
    noiseProfile.levelDbfs > -85
  ) {
    working = reduceNoiseWithProfile(working, sr, noiseProfile, {
      reductionDb: 10,
      removeHum: true,
    });
  }

  // 4. Trim leading & trailing silence with Zero-Crossing Snap (zc-snap)
  let startFrame = 0;
  let endFrame = working.length;

  if (opts.trimSilence && working.length > 64) {
    const postRanges = detectSilenceRanges(working, sr, {
      thresholdDb: opts.silenceThresholdDb,
      minSilenceMs: 60,
      hangoverMs: 30,
    });
    for (const r of postRanges) {
      if (r.startFrame === 0) {
        startFrame = Math.max(startFrame, r.endFrame);
      }
      if (r.endFrame >= working.length) {
        endFrame = Math.min(endFrame, r.startFrame);
      }
    }
    if (endFrame <= startFrame + 64) {
      // Safeguard: never erase the entire signal if everything was quiet
      startFrame = 0;
      endFrame = working.length;
    } else if (opts.snapZeroCrossing) {
      startFrame = snapFrameToNearestZeroCrossing(working, startFrame, 256);
      endFrame = snapFrameToNearestZeroCrossing(working, endFrame, 256);
      if (endFrame <= startFrame) {
        startFrame = 0;
        endFrame = working.length;
      }
    }
  } else if (opts.snapZeroCrossing && working.length > 64) {
    startFrame = snapFrameToNearestZeroCrossing(working, 0, 128);
    endFrame = snapFrameToNearestZeroCrossing(working, working.length - 1, 128);
    if (endFrame <= startFrame) {
      startFrame = 0;
      endFrame = working.length;
    }
  }

  const leadingTrimmedMs = Number(((startFrame / sr) * 1000).toFixed(1));
  const trailingTrimmedMs = Number((((working.length - endFrame) / sr) * 1000).toFixed(1));
  working = working.slice(startFrame, endFrame);

  // 5. Peak Normalization
  if (opts.normalizePeak && working.length > 0) {
    working = normalizePeak(working, opts.normalizeTargetDbfs);
  }

  const peakAfterDbfs = linearToDbfs(peakAmplitude(working));
  const rmsAfter = rmsDbfs(working);

  return {
    cleanedPcm: working,
    sampleRate: sr,
    noiseProfile,
    leadingTrimmedMs,
    trailingTrimmedMs,
    startFrameSnapped: startFrame,
    endFrameSnapped: endFrame,
    peakBeforeDbfs,
    peakAfterDbfs,
    rmsAfterDbfs: Number.isFinite(rmsAfter) ? Number(rmsAfter.toFixed(1)) : -Infinity,
    durationBeforeSec: Number(durationBeforeSec.toFixed(2)),
    durationAfterSec: Number((working.length / sr).toFixed(2)),
  };
}
