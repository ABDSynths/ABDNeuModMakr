// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 8: Master Wave Standard (24-bit / 96 kHz)
// Barrel público modularizado bajo `./masterWave/*` (P2.3 Oleada 2B)
// ─────────────────────────────────────────────────────────

export { findOptimalZeroCrossingLoop } from '@abdsynths/shared/dsp/slicer-loops/zeroCrossing.ts';
export {
  DEFAULT_MASTER_WAVE_CONFIG,
  HttpAiBridgeProvider,
  getActiveAiEnhancementProvider,
  registerAiEnhancementProvider,
  type AiEnhancementRequest,
  type AiEnhancementResponse,
  type AiModelCapability,
  type AudioEnhancementProvider,
} from './masterWave/aiBridgeProvider.ts';
export { expandShortLoopAndRelocate } from './masterWave/loopExpansion.ts';
export { downmixToClassicMono44k1, expandSpatialChannels } from './masterWave/spatialOps.ts';
export { applyDspEnhancement96k } from './masterWave/dspEnhancement96k.ts';
export { promoteBufferToMasterWave } from './masterWave/promoteBuffer.ts';
export { regenerateMasterWaveFromModel } from './masterWave/regenerateFromModel.ts';
export { regenerateMasterWaveFromLegacyBinaries } from './masterWave/regenerateFromLegacy.ts';
