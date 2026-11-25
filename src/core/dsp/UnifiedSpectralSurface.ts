// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 38: Unified Continuous Spectral Surface (Facade)
// Re-exports public contracts and builders from `./spectralSurface/*`.
// ─────────────────────────────────────────────────────────

export type {
  BuildUnifiedSurfaceInput,
  EvaluateSurfaceQuery,
  EvaluatedSurfaceVoice,
} from './spectralSurface/types.ts';

export { detectSurfaceTopology } from './spectralSurface/topology.ts';
export { resolveAdaptiveSurfaceResolution } from './spectralSurface/pitchAndResolution.ts';
export { extractModulationProfile } from './spectralSurface/modulationAndLandmarks.ts';
export { buildUnifiedSpectralSurface } from './spectralSurface/buildSurface.ts';
export { evaluateUnifiedSpectralSurface } from './spectralSurface/evaluateSurface.ts';
