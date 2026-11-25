// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Análisis espectral por zona
// Resumen que produce el pipeline para cada zona.
// ─────────────────────────────────────────────────────────

import type { MidiNote } from './primitives.ts';
import type {
  AcousticClassificationResult,
  AcousticDescriptors,
  DspAlgorithmMode,
  DspQualityScore,
} from './shared.ts';

/**
 * Per-zone spectral analysis summary produced by WebAudioPipeline.
 */
export interface ZoneAnalysisSummary {
  zoneId: string;
  lowKey: MidiNote;
  rootKey: MidiNote;
  highKey: MidiNote;
  sampleName: string;
  sampleRate: number;
  durationSec: number;
  detectedF0Hz: number;
  targetF0Hz: number;
  gridResidualCents: number;
  gridObservations: number;
  gridBand: 'no-data' | 'green' | 'amber' | 'orange';
  gridNotice: string;
  layerCount: number;
  frameCount: number;
  activePartials: number;
  octaveFoldCents: number;
  biGrid: boolean;
  amplitudes: number[];        // 64 canonical harmonic partial amplitudes (0..1)
  frequencyOffsets: number[];  // 64 canonical harmonic frequency offsets (Hz)
  dspAlgorithm?: DspAlgorithmMode;
  acousticDescriptors?: AcousticDescriptors;
  classification?: AcousticClassificationResult;
  qualityScore?: DspQualityScore;
}

