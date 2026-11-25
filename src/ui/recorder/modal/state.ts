import { AudioCaptureService } from '../../../core/AudioCaptureService.ts';
import {
  DEFAULT_AUTOSAMPLER_CONFIG,
  buildScheduleFromConfig,
  type AutoSamplerConfig,
} from '../../../core/autoSampler/MidiAutoSampleSession.ts';
import { WebMidiAutoSamplerService } from '../../../core/midi/WebMidiAutoSamplerService.ts';
import type { AudioRecorderContext, RecorderState } from '../types.ts';

/** Estado mutable del modal con los valores por defecto históricos de la Fase 34/37. */
export function createRecorderState(context: AudioRecorderContext): RecorderState {
  const autoSamplerConfig: AutoSamplerConfig = {
    ...DEFAULT_AUTOSAMPLER_CONFIG,
    manualVelocities: [...DEFAULT_AUTOSAMPLER_CONFIG.manualVelocities],
  };
  return {
    backdropEl: null,
    focusTrap: null,
    capture: new AudioCaptureService(),
    midi: new WebMidiAutoSamplerService(),
    context,
    devices: [],
    selectedDeviceId: '',
    takes: [],
    selectedTakeId: null,
    takeSeq: 0,
    rafId: 0,
    opening: false,
    silenceThresholdDb: -48,
    minSilenceMs: 120,
    denoiseReductionDb: 14,
    autoNormalizeOnFinish: false,
    autoDetectNoiseOnFinish: true,
    denoiseMode: 'noise_print',
    isDraggingSelection: false,
    dragAnchorFrame: 0,
    operatingMode: 'free_audio',
    liveWindowSec: 5,
    autoSamplerConfig,
    midiOutputs: [],
    midiInputs: [],
    activeSchedule: buildScheduleFromConfig(autoSamplerConfig),
    isSweepRunning: false,
    sweepAbortRequested: false,
    liveTracker: null,
    liveMidiUnsub: null,
    liveMarkers: [],
    showDrumHelpPanel: false,
    showManualExtractorPanel: false,
    pilotDiagnosticText: '',
    lastPilotRecommendation: null,
  };
}
