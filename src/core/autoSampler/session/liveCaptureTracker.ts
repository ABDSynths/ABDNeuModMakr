// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Live MIDI Capture State Tracker
// ─────────────────────────────────────────────────────────

import type { MidiAutoSampleManifest } from '@abdsynths/shared/contracts/recordingSession';
import {
  createMidiAutoSampleManifest,
  evaluateReleaseTailDecay,
  normalizeLiveCapturedMidiEvents,
} from '@abdsynths/shared/dsp/take';

export class LiveMidiCaptureTracker {
  private readonly sampleRate: number;
  private readonly maxReleaseMs: number;
  private activeNotes = new Map<
    number,
    {
      midiNote: number;
      velocity: number;
      noteOnFrame: number;
      noteOffFrame: number | null;
      hasOverlap: boolean;
    }
  >();
  private completedRawEvents: Array<{
    midiNote: number;
    velocity: number;
    noteOnFrame: number;
    noteOffFrame: number;
    tailEndFrame: number;
    hasPolyphonicOverlap?: boolean;
  }> = [];

  constructor(sampleRate: number, maxReleaseMs = 2000) {
    this.sampleRate = Math.max(1, sampleRate);
    this.maxReleaseMs = Math.max(100, maxReleaseMs);
  }

  public onNoteOn(midiNote: number, velocity: number, currentFrame: number): void {
    const frame = Math.max(0, Math.round(currentFrame));
    for (const [key, open] of Array.from(this.activeNotes.entries())) {
      if (open.noteOffFrame !== null) {
        this.completedRawEvents.push({
          midiNote: open.midiNote,
          velocity: open.velocity,
          noteOnFrame: open.noteOnFrame,
          noteOffFrame: open.noteOffFrame,
          tailEndFrame: Math.max(open.noteOffFrame + 64, frame),
          ...(open.hasOverlap ? { hasPolyphonicOverlap: true } : {}),
        });
        this.activeNotes.delete(key);
      } else {
        open.hasOverlap = true;
      }
    }

    const hadOtherHeld = this.activeNotes.size > 0;
    this.activeNotes.set(midiNote, {
      midiNote,
      velocity,
      noteOnFrame: frame,
      noteOffFrame: null,
      hasOverlap: hadOtherHeld,
    });
  }

  public onNoteOff(midiNote: number, currentFrame: number): void {
    const open = this.activeNotes.get(midiNote);
    if (!open) return;
    open.noteOffFrame = Math.max(open.noteOnFrame + 64, Math.round(currentFrame));
  }

  public pollReleaseTails(monoSoFar: Float32Array, noiseFloorDbfs = -65): void {
    for (const [key, open] of Array.from(this.activeNotes.entries())) {
      if (open.noteOffFrame === null) continue;
      if (monoSoFar.length <= open.noteOffFrame + 128) continue;
      const slice = monoSoFar.subarray(open.noteOnFrame);
      const decay = evaluateReleaseTailDecay(slice, {
        sampleRate: this.sampleRate,
        noteOffFrame: open.noteOffFrame - open.noteOnFrame,
        maxReleaseMs: this.maxReleaseMs,
        noiseFloorDbfs,
      });
      if (decay.tailFinished) {
        this.completedRawEvents.push({
          midiNote: open.midiNote,
          velocity: open.velocity,
          noteOnFrame: open.noteOnFrame,
          noteOffFrame: open.noteOffFrame,
          tailEndFrame: open.noteOnFrame + decay.approxTailEndFrame,
          ...(open.hasOverlap ? { hasPolyphonicOverlap: true } : {}),
        });
        this.activeNotes.delete(key);
      }
    }
  }

  public finalizeManifest(
    totalFrames: number,
    name = 'Live MIDI Capture',
    extendToFullKeybed = true
  ): MidiAutoSampleManifest {
    const endFrame = Math.max(128, totalFrames);
    for (const [, open] of this.activeNotes) {
      const noteOff = open.noteOffFrame ?? Math.max(open.noteOnFrame + 64, endFrame - 128);
      this.completedRawEvents.push({
        midiNote: open.midiNote,
        velocity: open.velocity,
        noteOnFrame: open.noteOnFrame,
        noteOffFrame: noteOff,
        tailEndFrame: Math.max(noteOff + 64, endFrame),
        ...(open.hasOverlap ? { hasPolyphonicOverlap: true } : {}),
      });
    }
    this.activeNotes.clear();

    const events = normalizeLiveCapturedMidiEvents(this.completedRawEvents, extendToFullKeybed);
    return createMidiAutoSampleManifest({
      name,
      mode: 'live_midi_capture',
      sampleRate: this.sampleRate,
      events,
    });
  }

  public getCapturedCount(): number {
    return this.completedRawEvents.length + this.activeNotes.size;
  }
}
