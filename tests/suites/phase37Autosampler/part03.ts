// Fase 37 — test 6 (part03) de la suite nativa MIDI AutoSampler.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import assert from 'node:assert/strict';
import { createMidiAutoSampleManifest } from '@abdsynths/shared/dsp/take';
import {
  appendResumedRecordingToManifest,
  applyPilotRecommendationToConfig,
  buildScheduleFromConfig,
  DEFAULT_AUTOSAMPLER_CONFIG,
  embedManifestInWavBytes,
  extractManifestFromWavBytes,
  getPendingOrFailedEventIndices,
  processAutoSampledRecording,
} from '../../../src/core/autoSampler/MidiAutoSampleSession.ts';
import { encodePcm16Wav } from '../../../src/core/dsp/WavDecoder.ts';

export function runPart03(): void {
  // ── Test 6: Resume Interrupted Sweep + Continuous Clean + Sustain-Bounded AutoLoop + Analog Detune + RIFF `atem` ──
  {
    const sr = 44100;
    const schedule = buildScheduleFromConfig({
      ...DEFAULT_AUTOSAMPLER_CONFIG,
      startOctave: 3, // C3 (48)
      octaveCount: 1,
      notesPerOctave: 2, // C3 (48) and F#3 (54)
      velocityLayers: 1,
      velocityCurve: 'linear',
    });
    assert.equal(schedule.length, 2);

    // Simulate recording Note 0 (C3 = 48, slightly detuned +12 cents from 130.81 Hz) first, leaving Note 1 pending
    const note0Freq = 130.8128 * Math.pow(2, 12 / 1200); // +12 cents
    const seg0Len = Math.round(0.9 * sr);
    const seg0 = new Float32Array(seg0Len);
    const n0On = Math.round(0.1 * sr);
    const n0Off = Math.round(0.6 * sr);
    const n0End = Math.round(0.85 * sr);
    for (let i = n0On; i < n0End; i++) {
      const t = (i - n0On) / sr;
      // After n0Off, decay exponentially
      const env = i <= n0Off ? 0.5 : 0.5 * Math.exp(-(i - n0Off) / (0.04 * sr));
      seg0[i] = env * Math.sin(2 * Math.PI * note0Freq * t);
    }

    schedule[0].status = 'recorded';
    schedule[0].noteOnFrame = n0On;
    schedule[0].noteOffFrame = n0Off;
    schedule[0].tailEndFrame = n0End;
    schedule[1].status = 'pending';

    const partialManifest = createMidiAutoSampleManifest({
      name: 'Interrupted Sweep',
      mode: 'auto_sweep',
      sampleRate: sr,
      events: schedule,
    });

    const pendingIndices = getPendingOrFailedEventIndices(partialManifest);
    assert.deepEqual(pendingIndices, [1], 'Only cell #1 must be marked pending for resume');

    // Now resume and record Note 1 (F#3 = 54, 185.0 Hz)
    const note1Freq = 440 * Math.pow(2, (schedule[1].midiNote - 69) / 12);
    const seg1Len = Math.round(0.9 * sr);
    const seg1 = new Float32Array(seg1Len);
    for (let i = n0On; i < n0End; i++) {
      const t = (i - n0On) / sr;
      const env = i <= n0Off ? 0.5 : 0.5 * Math.exp(-(i - n0Off) / (0.04 * sr));
      seg1[i] = env * Math.sin(2 * Math.PI * note1Freq * t);
    }

    const { mergedPcm, updatedManifest } = appendResumedRecordingToManifest(
      seg0,
      partialManifest,
      seg1,
      [
        {
          eventIndex: 1,
          localNoteOnFrame: n0On,
          localNoteOffFrame: n0Off,
          localTailEndFrame: n0End,
          status: 'recorded',
        },
      ]
    );

    assert.equal(
      getPendingOrFailedEventIndices(updatedManifest).length,
      0,
      'After resuming, 0 cells must remain pending'
    );

    // Process complete recording (Clean + Slice + Sustain-bounded AutoLoop + Analog Detune)
    const processed = processAutoSampledRecording(mergedPcm, updatedManifest, {
      cleanBeforeSlice: true,
      autoLoopSustained: true,
      autoCompensateAnalogDetune: true,
    });

    assert.equal(processed.slicerResult.slices.length, 2);
    assert.equal(processed.classicZones.length, 2);
    assert.equal(processed.extendedRegions.length, 2);

    // Verify AutoLoop is strictly bounded within [0 .. noteOffOffsetFrame] (never inside the release tail!)
    for (const sl of processed.slicerResult.slices) {
      assert.ok(sl.loopStartFrame !== undefined && sl.loopEndFrame !== undefined);
      assert.ok(
        sl.loopEndFrame! <= sl.noteOffOffsetFrame!,
        `Loop end (${sl.loopEndFrame}) must never enter the release tail after NoteOff (${sl.noteOffOffsetFrame})`
      );
    }

    // Verify analog detune compensation detected the +12 cent drift on Note 0
    const detune0 = processed.slicerResult.slices[0].detuneCents ?? 0;
    assert.ok(
      detune0 <= -6 && detune0 >= -18,
      `Analog detune compensation must counter +12 cent drift with ~-12 cents (got ${detune0})`
    );

    // Verify RTL latency measured by Pilot Calibration is automatically applied to slice cut boundaries
    const simulatedRtlSamples = 662; // ~15 ms at 44.1 kHz
    const cfgWithPilot = applyPilotRecommendationToConfig(DEFAULT_AUTOSAMPLER_CONFIG, {
      latencySamples: simulatedRtlSamples,
      latencyMs: 15.0,
      noiseFloorDbfs: -68,
      peakDbfs: -4,
      rationaleEn: 'pilot',
      rationale: 'pilot',
      attackTimeMs: 12,
      measuredReleaseTailMs: 420,
      recommendedGateDurationMs: 1000,
      recommendedMaxReleaseMs: 800,
      recommendedVelocityLayers: 3,
      recommendedVelocityCurve: 'high_precision',
      rationaleEs: 'Test Pilot Recommendation',
    });
    assert.equal(cfgWithPilot.calibratedLatencySamples, simulatedRtlSamples);
    assert.equal(cfgWithPilot.calibratedLatencyMs, 15.0);
    assert.equal(cfgWithPilot.gateDurationMs, 1000);

    const processedWithRtl = processAutoSampledRecording(mergedPcm, updatedManifest, cfgWithPilot);
    assert.equal(processedWithRtl.manifest.latencySamples, simulatedRtlSamples);
    const baseStart0 = processed.slicerResult.slices[0].startFrame;
    const shiftedStart0 = processedWithRtl.slicerResult.slices[0].startFrame;
    assert.ok(
      Math.abs(shiftedStart0 - baseStart0 - simulatedRtlSamples) <= 128,
      `Automatic RTL compensation (${simulatedRtlSamples} smp) must shift slice startFrame (${baseStart0} -> ${shiftedStart0})`
    );

    // Verify RIFF `atem` chunk round-trip persistence inside WAV bytes
    const rawWav = encodePcm16Wav(mergedPcm, sr);
    const wavWithManifest = embedManifestInWavBytes(rawWav, processed.manifest);
    const recovered = extractManifestFromWavBytes(wavWithManifest);
    assert.ok(recovered !== null, 'Manifest must be recoverable from RIFF atem chunk');
    assert.equal(recovered!.events.length, 2);
    assert.equal(recovered!.events[0].midiNote, 48);
    assert.equal(recovered!.events[1].midiNote, 54);
    console.log('  ✓ Test 6 passed: Resume interrupted sweep, automatic RTL compensation, sustain-bounded AutoLoop, analog detune & RIFF atem chunk');
  }
}
