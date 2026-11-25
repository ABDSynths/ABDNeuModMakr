// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Payloads de inspección que el pipeline produce para la UI
// (vista espectral A/B/C, editor de loops, trayectorias de parciales,
//  envolventes de ribbon y fuentes de proceso).
// ─────────────────────────────────────────────────────────

import type { MidiNote } from './primitives.ts';
import type { ZoneAnalysisSummary } from './analysis.ts';
import type {
  AcousticClassificationResult,
  DspQualityScore,
  LoopMode,
} from './shared.ts';

/**
 * Fase 13 — Waveform Loop Editor inspection & live editing payload for a zone/region sample.
 */
export interface ZoneLoopEditorData {
  zoneId: string;
  regionId?: string;
  sampleName: string;
  sampleRate: number;
  bitsPerSample?: number;
  byteSize?: number;
  numChannels: number;
  totalFrames: number;
  durationSec: number;
  /** Mono PCM samples (-1..+1) for high-precision zero-crossing & seam inspection */
  monoPcm: Float32Array;
  loopMode: LoopMode;
  loopStart: number;
  loopEnd: number;
  loopCrossfadeMs: number;
  rootKey: MidiNote;
  /**
   * True when loop points come from the region itself or from the WAV `smpl` chunk
   * (not from the 20%/85% editor defaults). Row audition only loops when this is set.
   */
  hasExplicitLoopPoints?: boolean;
}

/**
 * Temporal trajectory of a single harmonic partial across STFT frames,
 * tagged with its clustered neural layer index (0..3).
 */
export interface SpectralPartialTrack {
  partialIndex: number;        // 1..64 (1 = fundamental f0)
  harmonicMultiple: number;    // 1..64 (or 0.5n for interlaced sub-grid)
  layerIndex: number;          // 0..3 (clustered layer assignment)
  meanAmplitude: number;       // 0..1
  frames: {
    timeNorm: number;          // 0..1 normalized time
    freqHz: number;            // instantaneous frequency in Hz
    amplitude: number;         // normalized amplitude 0..1
  }[];
}

/**
 * Rich spectral & waveform inspection payload for Phase 4 (`SpectralView.ts`),
 * combining 2D STFT spectrogram, harmonic partial trajectories, and A/B waveforms.
 */
export interface ZoneSpectralInspection {
  zoneId: string;
  sampleName: string;
  sampleRate: number;
  durationSec: number;
  summary: ZoneAnalysisSummary;
  /** Downsampled [min, max] envelope peaks (e.g. 200 columns) for the original sample (A) */
  waveformPeaks: { min: number[]; max: number[]; rmsDb: number };
  /** Downsampled [min, max] envelope peaks (e.g. 200 columns) for the Scape/Sphere resynthesis (B) */
  resynthPeaks: { min: number[]; max: number[]; rmsDb: number };
  /** Downsampled [min, max] envelope peaks for the Enhanced DSP resynthesis (C) */
  enhancedResynthPeaks?: { min: number[]; max: number[]; rmsDb: number };
  /** Objective quality comparison between Original (A), Legacy DSP (B), and Enhanced DSP (C) */
  qualityScore?: DspQualityScore;
  /** Automatic acoustic classification for this zone */
  classification?: AcousticClassificationResult;
  /** 2D time-frequency spectrogram grid (normalized 0..1 dB magnitude) for Original (A) */
  spectrogram: {
    frameCount: number;
    binCount: number;
    maxFreqHz: number;
    magnitudes: number[][];    // [frameIndex][binIndex] in 0..1
  };
  /** 2D time-frequency spectrogram grid for Legacy Scape/Sphere Resynthesis (B) */
  legacySpectrogram?: {
    frameCount: number;
    binCount: number;
    maxFreqHz: number;
    magnitudes: number[][];
  };
  /** 2D time-frequency spectrogram grid for Enhanced DSP Resynthesis (C) */
  enhancedSpectrogram?: {
    frameCount: number;
    binCount: number;
    maxFreqHz: number;
    magnitudes: number[][];
  };
  /** Tracked harmonic partials with layer clustering assignments (active DSP algorithm) */
  partialTracks: SpectralPartialTrack[];
  /** Tracked harmonic partials for Legacy DSP (B) */
  legacyPartialTracks?: SpectralPartialTrack[];
  /** Tracked harmonic partials for Enhanced DSP (C) */
  enhancedPartialTracks?: SpectralPartialTrack[];
  /** 64-partial mean/peak amplitudes (0..1) for Legacy DSP resynthesis (B) */
  legacyPartials?: number[];
  /** 64-partial mean/peak amplitudes (0..1) for Enhanced DSP resynthesis (C) */
  enhancedPartials?: number[];
}

/** Normalized waveform envelope data for zone ribbons */
export interface ZoneRibbonWaveforms {
  lowOriginal: number[];
  highOriginal: number[] | null;
  processed: number[] | null;
  hasProcessed: boolean;
}

/** Audio source inspection across session zones */
export interface ProcessSourcesInspection {
  importedSources: string[];
  newAudioSources: string[];
  importedComplexity: number | null;
  complexityChanged: boolean;
}
