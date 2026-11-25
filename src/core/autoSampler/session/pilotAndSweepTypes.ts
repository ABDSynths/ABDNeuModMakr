// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Sweep Adapter Contracts & Pilot Capture
// ─────────────────────────────────────────────────────────

import type { MidiCapturedNoteEvent } from '@abdsynths/shared/contracts/recordingSession';
import {
  analyzePilotNoteResponse,
  type NoiseProfile,
  type PilotNoteRecommendation,
} from '@abdsynths/shared/dsp/take';
import type { AutoSamplerConfig } from './configTypes.ts';

export interface AutoSamplerLiveMarker {
  frame: number;
  kind: 'noteOn' | 'noteOff' | 'tailEnd';
  label: string;
}

export interface SweepEngineAdapter<TTake> {
  getSampleRate(): number;
  startRecording(): void;
  stopRecording(): TTake;
  getRecordedSec(): number;
  getRecentMonoSamples(windowFrames: number): Float32Array;
}

export interface SweepMidiAdapter {
  setChannel(channel: number): void;
  sendNoteOn(midiNote: number, velocity: number, channel?: number): boolean;
  sendNoteOff(midiNote: number, channel?: number): boolean;
  sendAllNotesOff(channel?: number): void;
}

export interface SweepOrchestratorCallbacks<TTake> {
  schedule: MidiCapturedNoteEvent[];
  targetIndices: number[];
  config: AutoSamplerConfig;
  engine: SweepEngineAdapter<TTake>;
  midi: SweepMidiAdapter;
  mixToMono: (take: TTake) => Float32Array;
  isAborted: () => boolean;
  onMarker?: (marker: AutoSamplerLiveMarker) => void;
  onProgress?: () => void;
}

export interface SweepOrchestratorResult<TTake> {
  rawTake: TTake;
  newMono: Float32Array;
  capturedPreRollProfile?: NoiseProfile;
  measuredLatencySamples: number;
  updatedEvents: Array<{
    eventIndex: number;
    localNoteOnFrame: number;
    localNoteOffFrame: number;
    localTailEndFrame: number;
    peakDbfs?: number;
    status?: 'recorded' | 'failed';
  }>;
}

export async function runPilotNoteCaptureSession<TTake>(params: {
  engine: SweepEngineAdapter<TTake>;
  midi: SweepMidiAdapter;
  mixToMono: (take: TTake) => Float32Array;
  midiNote?: number;
  velocity?: number;
}): Promise<PilotNoteRecommendation> {
  const { engine, midi, mixToMono, midiNote = 60, velocity = 100 } = params;
  engine.startRecording();
  const sr = engine.getSampleRate();
  let triggerFrame = 0;
  let noteOffFrame = 0;
  try {
    await new Promise((r) => setTimeout(r, 320));
    triggerFrame = Math.round(engine.getRecordedSec() * sr);
    midi.sendNoteOn(midiNote, velocity);
    await new Promise((r) => setTimeout(r, 400));
    noteOffFrame = Math.round(engine.getRecordedSec() * sr);
    midi.sendNoteOff(midiNote);
    await new Promise((r) => setTimeout(r, 450));
  } finally {
    midi.sendAllNotesOff();
  }
  const pilotTake = engine.stopRecording();
  const mono = mixToMono(pilotTake);
  return analyzePilotNoteResponse(mono, sr, triggerFrame, noteOffFrame);
}
