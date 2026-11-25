// Fase 37 — tests 1–2 (part01) de la suite nativa MIDI AutoSampler.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import assert from 'node:assert/strict';
import { computeVelocityLayers, generateSweepSchedule } from '@abdsynths/shared/dsp/take';
import { WebMidiAutoSamplerService } from '../../../src/core/midi/WebMidiAutoSamplerService.ts';

export async function runPart01(): Promise<void> {
  // ── Test 1: Spike 0 WebMidiAutoSamplerService + Sustain Pedal Hold + Jitter Smoke Test ──
  {
    const midi = new WebMidiAutoSamplerService();
    const captured: Array<{ type: string; note: number; velocity: number }> = [];
    midi.onInputMessage((msg) => {
      if (msg.type === 'noteon' || msg.type === 'noteoff') {
        captured.push({ type: msg.type, note: msg.note, velocity: msg.velocity });
      }
    });

    // Engage sustain pedal (CC 64 = 127) -> NoteOff should be deferred until pedal release
    midi.dispatchIncomingMessage([0xb0, 64, 127], 10);
    midi.dispatchIncomingMessage([0x90, 60, 100], 20);
    midi.dispatchIncomingMessage([0x80, 60, 0], 50);
    assert.equal(captured.length, 1, 'NoteOff must be held while sustain pedal is depressed');
    assert.equal(captured[0].type, 'noteon');

    // Release sustain pedal (CC 64 = 0) -> deferred NoteOff is emitted immediately
    midi.dispatchIncomingMessage([0xb0, 64, 0], 80);
    assert.equal(captured.length, 2, 'Releasing sustain pedal must emit the deferred NoteOff');
    assert.equal(captured[1].type, 'noteoff');
    assert.equal(captured[1].note, 60);

    const jitter = await midi.runMidiJitterSmokeTest(35);
    assert.equal(jitter.notesSent, 3);
    assert.ok(jitter.avgJitterMs >= 0 && jitter.avgJitterMs < 50, 'Jitter smoke test must complete cleanly');
    console.log('  ✓ Test 1 passed: WebMidiAutoSamplerService + Sustain CC64 + Spike 0 Jitter test');
  }

  // ── Test 2: All 5 Velocity Curves & Parametric Sweep Schedule ──
  {
    const curves = [
      'linear',
      'high_precision',
      'low_precision',
      'classic_neuron_2layer',
      'manual_table',
    ] as const;

    for (const curve of curves) {
      const layers = computeVelocityLayers({
        layerCount: 4,
        curve,
        manualVelocities: [30, 70, 100, 125],
      });
      assert.ok(layers.length >= 2, `Curve ${curve} must produce layers`);
      assert.equal(layers[0].lowVel, 1, `Curve ${curve} must start at velocity 1`);
      assert.equal(
        layers[layers.length - 1].highVel,
        127,
        `Curve ${curve} must end at velocity 127`
      );
      for (let i = 1; i < layers.length; i++) {
        assert.equal(
          layers[i].lowVel,
          layers[i - 1].highVel + 1,
          `Curve ${curve} velocity ranges must be contiguous without gaps`
        );
      }
    }

    // Verify high_precision puts narrower bands at the top than at the bottom
    const hiPrec = computeVelocityLayers({ layerCount: 4, curve: 'high_precision' });
    const lowSpan = hiPrec[0].highVel - hiPrec[0].lowVel;
    const highSpan = hiPrec[hiPrec.length - 1].highVel - hiPrec[hiPrec.length - 1].lowVel;
    assert.ok(highSpan < lowSpan, 'high_precision curve must allocate finer steps in high velocities');

    // Verify schedule generation for 4 notes/octave across 2 octaves starting at C2 (MIDI 36)
    const schedule = generateSweepSchedule({
      startOctave: 2,
      octaveCount: 2,
      notesPerOctave: 4, // step = 3 semitones -> 8 notes * 2 vel layers = 16 cells
      velocityConfig: { layerCount: 2, curve: 'classic_neuron_2layer' },
      extendToFullKeybed: true,
    });
    assert.equal(schedule.length, 16, '2 octaves * 4 notes/oct * 2 velocity layers = 16 events');
    assert.equal(schedule[0].lowKey, 0, 'First note must extend down to MIDI 0');
    assert.equal(schedule[schedule.length - 1].highKey, 127, 'Last note must extend up to MIDI 127');
    console.log('  ✓ Test 2 passed: Velocity curves (5 modes) & Parametric Sweep Schedule');
  }
}
