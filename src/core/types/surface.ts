// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Superficie espectral unificada (Fase 39)
// Resinator / Sonic Matter Lab: topología, resolución y tempo-sync.
// ─────────────────────────────────────────────────────────

import type { AxionikSurfaceTempoSync } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';

export interface UnifiedSurfaceUiConfig {
  /** 'auto' (default) detects melodic_surface vs drum_kit_surface from F0 monotonicity & Bark formants */
  topologyMode?: 'auto' | 'melodic_surface' | 'drum_kit_surface';
  /** 'auto' (default) scales 32p..256p from harmonic density; 'manual' uses ProcessConfig.complexity (1..10) */
  resolutionStrategy?: 'auto' | 'manual';
  /**
   * Chimera Mode: When false (default), accidental intruder samples from other instruments are isolated.
   * When true, intentionally interpolates across disparate instruments to create hybrid chimeras.
   */
  includeOutliers?: boolean;
  /** Preserve phase-locked PCM micro-transient in the first ~20 ms (default true). */
  preserveHybridTransients?: boolean;
  /** Bark formant body locking (0..1, default 1.0 prevents chipmunk formant shift). */
  formantLock01?: number;
  /** Spectral attack shortening (0..1, default 0; 1 jumps directly to canonicalAttackPeakFrame). */
  attackShorten01?: number;
  /** Extra synthesized spectral release tail in seconds (0..10, default 0). */
  releaseExtendSec?: number;
  /** Inharmonicity stiffness B (0..0.05, 0 = pure string, >0.01 = stiff bar / metallic bell). */
  inharmonicityB?: number;
  /** Even/Odd harmonic parity (-1 = odd/hollow tube, 0 = neutral, +1 = even/warm). */
  parity?: number;
  /** Balance between harmonic partials (0) and DDSP stochastic residual air/noise (1). */
  residualMix?: number;
  /**
   * Fase 39.4 — Tempo-Sync & REX Loop / Melodic Groove parameters for the ABDAxionikVS Resynator v2.
   * When `enabled === true`, the Resynator advances spectral frames at `(hostBpm / sourceBpm)`
   * without shifting pitch or Bark formants.
   */
  tempoSync?: AxionikSurfaceTempoSync;
}

export const DEFAULT_UNIFIED_SURFACE_CONFIG: UnifiedSurfaceUiConfig = {
  topologyMode: 'auto',
  resolutionStrategy: 'auto',
  includeOutliers: false,
  preserveHybridTransients: true,
  formantLock01: 1.0,
  attackShorten01: 0,
  releaseExtendSec: 0,
  inharmonicityB: 0,
  parity: 0,
  residualMix: 0.15,
  tempoSync: {
    enabled: false,
    sourceBpm: 120,
    targetBpm: 120,
    barCount: 2,
    timeSignature: [4, 4],
    grooveMode: 'free',
  },
};
