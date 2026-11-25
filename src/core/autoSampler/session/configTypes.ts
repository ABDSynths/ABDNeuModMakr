// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Session Config Types, Defaults & Pilot Helper
// ─────────────────────────────────────────────────────────

import type {
  AutoSamplerCaptureMode,
  AutoSamplerReleaseMode,
  AutoSamplerVelocityCurve,
  MidiAutoSampleManifest,
} from '@abdsynths/shared/contracts/recordingSession';
import type {
  NoiseProfile,
  NotesPerOctaveOption,
  PilotNoteRecommendation,
} from '@abdsynths/shared/dsp/take';
import type { SlicerResult } from '../../dsp/AudioSlicerEngine.ts';
import type { ExtendedRegion, Zone } from '../../types.ts';
import type { ParsedDrumHitMap } from '../drumMapParser.ts';

export function toFullNoiseProfile(
  np:
    | { levelDbfs: number; spectrumBands: number[]; hum50HzDb?: number; hum60HzDb?: number }
    | undefined
): NoiseProfile | undefined {
  if (!np) return undefined;
  return {
    levelDbfs: np.levelDbfs,
    spectrumBands: [...np.spectrumBands],
    hum50HzDb: np.hum50HzDb ?? -Infinity,
    hum60HzDb: np.hum60HzDb ?? -Infinity,
  };
}

export interface AutoSamplerConfig {
  mode: AutoSamplerCaptureMode;
  midiChannel: number;
  startOctave: number;
  octaveCount: number;
  notesPerOctave: NotesPerOctaveOption;
  velocityLayers: number;
  velocityCurve: AutoSamplerVelocityCurve;
  manualVelocities: number[];
  roundRobinCount: number;
  gateDurationMs: number;
  releaseMode: AutoSamplerReleaseMode;
  maxReleaseMs: number;
  cleanBeforeSlice: boolean;
  autoLoopSustained: boolean;
  autoCompensateAnalogDetune: boolean;
  extendToFullKeybed: boolean;
  calibratedLatencyMs: number;
  calibratedLatencySamples: number;
  extraLatencyOffsetMs: number;
  drumMap?: ParsedDrumHitMap | null;
}

export const DEFAULT_AUTOSAMPLER_CONFIG: AutoSamplerConfig = {
  mode: 'auto_sweep',
  midiChannel: 1,
  startOctave: 2,
  octaveCount: 3,
  notesPerOctave: 4,
  velocityLayers: 2,
  velocityCurve: 'classic_neuron_2layer',
  manualVelocities: [60, 120],
  roundRobinCount: 1,
  gateDurationMs: 1200,
  releaseMode: 'auto_decay',
  maxReleaseMs: 1800,
  cleanBeforeSlice: true,
  autoLoopSustained: true,
  autoCompensateAnalogDetune: true,
  extendToFullKeybed: true,
  calibratedLatencyMs: 0,
  calibratedLatencySamples: 0,
  extraLatencyOffsetMs: 0,
  drumMap: null,
};

export function applyPilotRecommendationToConfig(
  config: AutoSamplerConfig,
  diag: PilotNoteRecommendation,
  options: { applyEnvelopeAndVelocity?: boolean } = { applyEnvelopeAndVelocity: true }
): AutoSamplerConfig {
  const next: AutoSamplerConfig = {
    ...config,
    calibratedLatencyMs: diag.latencyMs,
    calibratedLatencySamples: diag.latencySamples,
  };
  if (options.applyEnvelopeAndVelocity !== false) {
    next.gateDurationMs = diag.recommendedGateDurationMs;
    next.maxReleaseMs = diag.recommendedMaxReleaseMs;
    next.velocityLayers = diag.recommendedVelocityLayers;
    next.velocityCurve = diag.recommendedVelocityCurve;
  }
  return next;
}

export interface ManualVelocityValidationResult {
  valid: boolean;
  errors: string[];
  errorMessage?: string;
  duplicateIndices: number[];
  outOfRangeIndices: number[];
  unsorted: boolean;
  sanitized: number[];
  sanitizedVelocities: number[];
}

export function getMaxOctavesForStartOctave(startOctave: number): number {
  const startMidi = Math.max(0, Math.min(120, (Math.round(startOctave) + 1) * 12));
  return Math.max(1, Math.min(7, Math.floor((128 - startMidi) / 12)));
}

export type CoherenceChangeField =
  | 'velocityLayers'
  | 'velocityCurve'
  | 'manualVelocities'
  | 'startOctave'
  | 'octaveCount';

export interface CoherenceMutationInput {
  changedField?: CoherenceChangeField;
  newStartOctave?: number;
  newOctaveCount?: number;
  newVelocityLayers?: number;
  newVelocityCurve?: AutoSamplerVelocityCurve;
  newManualVelocities?: number[];
}

export interface AutoSamplerProcessedOutput {
  manifest: MidiAutoSampleManifest;
  cleanedMonoPcm: Float32Array;
  slicerResult: SlicerResult;
  classicZones: Zone[];
  extendedRegions: ExtendedRegion[];
  audioBuffers: Map<string, ArrayBuffer>;
}
