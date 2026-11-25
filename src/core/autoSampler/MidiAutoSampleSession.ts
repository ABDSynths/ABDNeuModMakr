// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 37.4 & 37.6: MIDI AutoSampler Session Facade
// Re-exports public contracts, tracker, sweep orchestrator & processors
// implemented under `./session/*`.
// ─────────────────────────────────────────────────────────

export { measureMidiToAudioLatency } from '@abdsynths/shared/dsp/take';

export {
  DEFAULT_AUTOSAMPLER_CONFIG,
  applyPilotRecommendationToConfig,
  getMaxOctavesForStartOctave,
  type AutoSamplerConfig,
  type AutoSamplerProcessedOutput,
  type CoherenceChangeField,
  type CoherenceMutationInput,
  type ManualVelocityValidationResult,
} from './session/configTypes.ts';

export {
  resizeManualVelocityList,
  validateManualVelocities,
} from './session/manualVelocities.ts';

export {
  buildScheduleFromConfig,
  enforceAutoSamplerConfigCoherence,
  getPendingOrFailedEventIndices,
} from './session/scheduleAndCoherence.ts';

export { LiveMidiCaptureTracker } from './session/liveCaptureTracker.ts';
export { processAutoSampledRecording } from './session/processRecording.ts';

export {
  appendResumedRecordingToManifest,
  embedManifestInWavBytes,
  extractManifestFromWavBytes,
} from './session/manifestPersistence.ts';

export {
  runPilotNoteCaptureSession,
  type AutoSamplerLiveMarker,
  type SweepEngineAdapter,
  type SweepMidiAdapter,
  type SweepOrchestratorCallbacks,
  type SweepOrchestratorResult,
} from './session/pilotAndSweepTypes.ts';

export { runScheduledSweepOrchestrator } from './session/sweepOrchestrator.ts';
