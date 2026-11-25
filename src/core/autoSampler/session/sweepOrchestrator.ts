// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Scheduled Sweep Orchestrator Loop
// ─────────────────────────────────────────────────────────

import {
  capturePreRollNoiseProfile,
  evaluateReleaseTailDecay,
  measureMidiToAudioLatency,
  peakAmplitude,
  type NoiseProfile,
} from '@abdsynths/shared/dsp/take';
import { toFullNoiseProfile } from './configTypes.ts';
import type {
  SweepOrchestratorCallbacks,
  SweepOrchestratorResult,
} from './pilotAndSweepTypes.ts';

export async function runScheduledSweepOrchestrator<TTake>(
  params: SweepOrchestratorCallbacks<TTake>
): Promise<SweepOrchestratorResult<TTake>> {
  const { schedule, targetIndices, config, engine, midi, mixToMono, isAborted, onMarker, onProgress } =
    params;

  midi.setChannel(config.midiChannel);
  const sr = engine.getSampleRate();
  engine.startRecording();

  const updatedEvents: SweepOrchestratorResult<TTake>['updatedEvents'] = [];
  let capturedPreRollProfile: NoiseProfile | undefined;

  try {
    await new Promise((r) => setTimeout(r, 350));
    const preRollFrames = Math.max(64, Math.round(engine.getRecordedSec() * sr));
    const preRollPcm = engine.getRecentMonoSamples(preRollFrames);
    if (preRollPcm.length >= 64) {
      capturedPreRollProfile = toFullNoiseProfile(capturePreRollNoiseProfile(preRollPcm, sr));
    }
    const noiseFloorDb = capturedPreRollProfile?.levelDbfs ?? -65;

    for (const idx of targetIndices) {
      if (isAborted()) break;

      const cell = schedule[idx];
      cell.status = 'recording';
      onProgress?.();

      const noteOnFrame = Math.round(engine.getRecordedSec() * sr);
      cell.noteOnFrame = noteOnFrame;
      onMarker?.({
        frame: noteOnFrame,
        kind: 'noteOn',
        label: `${cell.customName || cell.noteName} v${cell.velocity}`,
      });

      midi.sendNoteOn(cell.midiNote, cell.velocity);

      const gateMs = Math.max(80, config.gateDurationMs);
      await new Promise((r) => setTimeout(r, gateMs));

      const noteOffFrame = Math.round(engine.getRecordedSec() * sr);
      cell.noteOffFrame = noteOffFrame;
      onMarker?.({ frame: noteOffFrame, kind: 'noteOff', label: 'NoteOff' });
      midi.sendNoteOff(cell.midiNote);

      const maxRelMs = Math.max(100, config.maxReleaseMs);
      if (config.releaseMode === 'fixed_time') {
        await new Promise((r) => setTimeout(r, maxRelMs));
      } else {
        const pollStepMs = 60;
        let waitedMs = 0;
        while (waitedMs < maxRelMs && !isAborted()) {
          await new Promise((r) => setTimeout(r, pollStepMs));
          waitedMs += pollStepMs;
          const totalRecordedNow = Math.round(engine.getRecordedSec() * sr);
          const cellSpan = Math.max(128, totalRecordedNow - noteOnFrame);
          const cellAudio = engine.getRecentMonoSamples(cellSpan);
          const relOffset = Math.max(0, noteOffFrame - noteOnFrame);
          const decay = evaluateReleaseTailDecay(cellAudio, {
            sampleRate: sr,
            noteOffFrame: relOffset,
            maxReleaseMs: maxRelMs,
            noiseFloorDbfs: noiseFloorDb,
          });
          if (decay.tailFinished) break;
        }
      }

      const tailEndFrame = Math.round(engine.getRecordedSec() * sr);
      cell.tailEndFrame = tailEndFrame;
      onMarker?.({ frame: tailEndFrame, kind: 'tailEnd', label: 'TailEnd' });

      const recentCellSamples = engine.getRecentMonoSamples(
        Math.max(64, tailEndFrame - noteOnFrame)
      );
      const pkAmp = peakAmplitude(recentCellSamples);
      const pk = pkAmp <= 1e-6 ? -Infinity : 20 * Math.log10(pkAmp);
      cell.peakDbfs = pk;
      cell.status = isAborted() ? 'pending' : 'recorded';

      if (!isAborted()) {
        updatedEvents.push({
          eventIndex: idx,
          localNoteOnFrame: noteOnFrame,
          localNoteOffFrame: noteOffFrame,
          localTailEndFrame: tailEndFrame,
          peakDbfs: pk,
          status: 'recorded',
        });
      }
      onProgress?.();
    }
  } finally {
    midi.sendAllNotesOff();
  }

  const rawTake = engine.stopRecording();
  const newMono = mixToMono(rawTake);

  let measuredLatencySamples =
    config.calibratedLatencySamples > 0
      ? config.calibratedLatencySamples
      : Math.max(0, Math.round((config.calibratedLatencyMs / 1000) * sr));

  if (measuredLatencySamples === 0 && updatedEvents.length > 0 && newMono.length > 128) {
    const firstEv = updatedEvents[0];
    const lat = measureMidiToAudioLatency(
      newMono,
      sr,
      firstEv.localNoteOnFrame,
      capturedPreRollProfile?.levelDbfs ?? -65
    );
    if (lat.latencySamples > 0 && lat.peakDbfs > (capturedPreRollProfile?.levelDbfs ?? -65) + 6) {
      measuredLatencySamples = lat.latencySamples;
    }
  }

  return {
    rawTake,
    newMono,
    capturedPreRollProfile,
    measuredLatencySamples,
    updatedEvents,
  };
}
