// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Spectral Surface Types & Math Helpers
// ─────────────────────────────────────────────────────────

import type {
  AxionikHybridTransient,
  AxionikRegion,
  AxionikSpectralFrame,
  AxionikSpectralModel,
  AxionikSurfaceModulationProfile,
  AxionikSurfaceTempoSync,
  AxionikSurfaceTopology,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { clamp } from '../DspMath.ts';

export interface BuildUnifiedSurfaceInput {
  regions: AxionikRegion[];
  primarySpectral: AxionikSpectralModel;
  spectralBySample?: Record<string, AxionikSpectralModel>;
  detectedCategory?: string;
  /** 'auto' (default) adapts K and T to harmonic/temporal content; 'manual' uses `complexity` (1..10). */
  resolutionStrategy?: 'auto' | 'manual';
  /** Complexity 1..10 when `resolutionStrategy === 'manual'`. */
  complexity?: number;
  /** Optional explicit topology override ('auto' by default). */
  topologyOverride?: 'auto' | AxionikSurfaceTopology;
  /** Optional Tempo-Sync & REX/Groove metadata persisted for the ABDAxionikVS Resynator v2. */
  tempoSync?: AxionikSurfaceTempoSync;
}

export interface EvaluateSurfaceQuery {
  /** Target MIDI note (0..127, supports fractional microtonal values like 60.5). */
  midiNote: number;
  /** Target MIDI velocity (1..127). */
  velocity: number;
  /**
   * Attack shortening factor (0..1):
   * 0 = original attack trajectory, 1 = jump directly to `canonicalAttackPeakFrame` (instant attack).
   */
  attackShorten01?: number;
  /**
   * Extra release extension in seconds (>= 0):
   * Synthesizes natural decaying tail frames beyond the original sample using `hfDampingDbPerSec`.
   */
  releaseExtendSec?: number;
  /**
   * Formant preservation factor (0..1, default 1.0):
   * 1.0 locks the 24-Bark body resonance to prevent "chipmunk" formant shifting on transposition.
   */
  formantLock01?: number;
  /**
   * Optional round-robin / hit variation seed (0..1) for `drum_kit_surface` anti-machine-gun variation.
   */
  roundRobinSeed?: number;
  /**
   * When false (default), nodes flagged as `isTimbralOutlier` (intruder samples from another instrument)
   * are bypassed during melodic surface interpolation so they do not create a foreign timbral island.
   * Set to true to intentionally morph through outlier samples.
   */
  includeOutliers?: boolean;
  /**
   * Optional DAW Host BPM (e.g. 128). When `surface.tempoSync?.enabled` is true, frame timestamps
   * scale by `sourceBpm / hostBpm` so rhythmic/melodic loops lock to DAW tempo without pitch shift.
   */
  hostBpm?: number;
}

export interface EvaluatedSurfaceVoice {
  topology: AxionikSurfaceTopology;
  midiNote: number;
  targetF0Hz: number;
  velocity: number;
  partialCount: number;
  frameCount: number;
  startFrameIndex: number;
  sustainStartFrame: number;
  sustainEndFrame: number;
  sustainBehavior: 'looping_orbit' | 'decaying_oneshot';
  modulation: AxionikSurfaceModulationProfile;
  hybridTransient?: AxionikHybridTransient;
  /** Playback rate multiplier applied when `surface.tempoSync?.enabled` and `query.hostBpm` are active (1.0 = unscaled). */
  tempoScaleFactor?: number;
  frames: AxionikSpectralFrame[];
}

export interface BlendedSurfaceNodeResult {
  frames: AxionikSpectralFrame[];
  modulation: AxionikSurfaceModulationProfile;
  sustainBehavior: 'looping_orbit' | 'decaying_oneshot';
  hfDampingDbPerSec: number;
  hybridTransient?: AxionikHybridTransient;
}

export function roundTo(v: number, decimals: number): number {
  if (!Number.isFinite(v)) return 0;
  const m = 10 ** decimals;
  return Math.round(v * m) / m;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 1;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < n; i++) {
    // Convert dB (-96..0) to positive weight (0..96) so silence is 0 and strong formants are positive
    const va = Math.max(0, (a[i] ?? -96) + 96);
    const vb = Math.max(0, (b[i] ?? -96) + 96);
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 1e-9 ? clamp(dot / denom, 0, 1) : 1;
}
