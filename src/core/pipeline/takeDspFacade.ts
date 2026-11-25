// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CoreService Take-DSP Boundary (P2.11)
// Encapsula el DSP de tomas del paquete compartido (`dsp/take/*`) para que
// `src/ui/**` no lo importe directamente, igual que `core.media` hace con los
// codecs y `core.slicer` con el motor de cortes.
// ─────────────────────────────────────────────────────────

import {
  captureNoisePrintFromRegion,
  reduceNoiseWithProfile,
} from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import { encodeWav16 } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import {
  classifyTake,
  computeNoiseProfile,
  computeVelocityLayers,
  createMidiAutoSampleManifest,
  dcBlock,
  detectSilenceRanges,
  extractTakeFeatures,
  midiNoteToStandardName,
  normalizePeak,
  normalizeRms,
  peakAmplitude,
  trimSilence,
} from '@abdsynths/shared/dsp/take/takeDsp.ts';

/** Superficie DSP de tomas que la UI del recorder y del chopper puede invocar. */
export interface CoreTakeDspBoundary {
  readonly encodeWav16: typeof encodeWav16;
  readonly peakAmplitude: typeof peakAmplitude;
  readonly normalizePeak: typeof normalizePeak;
  readonly normalizeRms: typeof normalizeRms;
  readonly dcBlock: typeof dcBlock;
  readonly detectSilenceRanges: typeof detectSilenceRanges;
  readonly trimSilence: typeof trimSilence;
  readonly computeNoiseProfile: typeof computeNoiseProfile;
  readonly classifyTake: typeof classifyTake;
  readonly extractTakeFeatures: typeof extractTakeFeatures;
  readonly captureNoisePrintFromRegion: typeof captureNoisePrintFromRegion;
  readonly reduceNoiseWithProfile: typeof reduceNoiseWithProfile;
  readonly createMidiAutoSampleManifest: typeof createMidiAutoSampleManifest;
  readonly midiNoteToStandardName: typeof midiNoteToStandardName;
  readonly computeVelocityLayers: typeof computeVelocityLayers;
}

export function createCoreTakeDspBoundary(): CoreTakeDspBoundary {
  return Object.freeze({
    encodeWav16,
    peakAmplitude,
    normalizePeak,
    normalizeRms,
    dcBlock,
    detectSilenceRanges,
    trimSilence,
    computeNoiseProfile,
    classifyTake,
    extractTakeFeatures,
    captureNoisePrintFromRegion,
    reduceNoiseWithProfile,
    createMidiAutoSampleManifest,
    midiNoteToStandardName,
    computeVelocityLayers,
  });
}
