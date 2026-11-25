// Fase 37 — tests 3–5 (part02) de la suite nativa MIDI AutoSampler.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import assert from 'node:assert/strict';
import {
  analyzePilotNoteResponse,
  capturePreRollNoiseProfile,
  evaluateReleaseTailDecay,
  findSampleAccurateSyncOffset,
  measureMidiToAudioLatency,
} from '@abdsynths/shared/dsp/take';
import {
  extractDrumMapFromManualTextDeterministic,
  FACTORY_DRUM_MAP_PRESETS,
  parseDrumHitMapFile,
} from '../../../src/core/autoSampler/drumMapParser.ts';
import { LiveMidiCaptureTracker } from '../../../src/core/autoSampler/MidiAutoSampleSession.ts';

export function runPart02(): void {
  // ── Test 3: Release Tail Decay, RTL Latency, FFT Sync Offset & Pre-Roll Noise Print ──
  {
    const sr = 44100;
    const noteOffFrame = Math.round(0.2 * sr);
    const totalFrames = Math.round(1.0 * sr);
    const decayingAudio = new Float32Array(totalFrames);

    for (let i = 0; i < totalFrames; i++) {
      const t = i / sr;
      const env = i <= noteOffFrame ? 0.6 : 0.6 * Math.exp(-(i - noteOffFrame) / (0.04 * sr));
      decayingAudio[i] = env * Math.sin(2 * Math.PI * 220 * t);
    }

    const decayRes = evaluateReleaseTailDecay(decayingAudio, {
      sampleRate: sr,
      noteOffFrame,
      maxReleaseMs: 800,
      noiseFloorDbfs: -60,
    });
    assert.equal(decayRes.tailFinished, true, 'Decaying release tail must be detected as finished before timeout');
    assert.equal(decayRes.reason, 'decayed_to_noise_floor');
    assert.ok(
      decayRes.approxTailEndFrame > noteOffFrame && decayRes.approxTailEndFrame < totalFrames,
      'approxTailEndFrame must lie after noteOffFrame and before max timeout'
    );

    // Latency measurement & FFT cross-correlation sync offset
    const refSig = new Float32Array(2048);
    const delayedSig = new Float32Array(2048);
    const trueShift = 180;
    for (let i = 0; i < 600; i++) {
      const val = Math.sin(2 * Math.PI * 440 * (i / sr)) * Math.exp(-i / 250);
      refSig[100 + i] = val;
      delayedSig[100 + trueShift + i] = val;
    }
    const fftOffset = findSampleAccurateSyncOffset(refSig, delayedSig);
    assert.ok(Math.abs(fftOffset - trueShift) <= 2, `FFT cross-correlation offset (${fftOffset}) must match true shift (${trueShift})`);

    const rtl = measureMidiToAudioLatency(delayedSig, sr, 100, -60);
    assert.ok(Math.abs(rtl.latencySamples - trueShift) <= 12, 'Onset detector must locate shifted attack');

    // Pre-Roll Noise Print with DC offset
    const dcNoisyPreRoll = new Float32Array(4096);
    for (let i = 0; i < dcNoisyPreRoll.length; i++) {
      dcNoisyPreRoll[i] = 0.25 + 0.001 * Math.sin(i * 0.3); // strong 0.25 DC bias + quiet floor
    }
    const profile = capturePreRollNoiseProfile(dcNoisyPreRoll, sr);
    assert.ok(
      profile.levelDbfs < -35,
      `capturePreRollNoiseProfile must remove DC bias before measuring floor (got ${profile.levelDbfs.toFixed(1)} dBFS)`
    );

    const pilotAudio = new Float32Array(dcNoisyPreRoll.length + decayingAudio.length);
    pilotAudio.set(dcNoisyPreRoll, 0);
    pilotAudio.set(decayingAudio, dcNoisyPreRoll.length);
    const pilotDiag = analyzePilotNoteResponse(
      pilotAudio,
      sr,
      dcNoisyPreRoll.length,
      dcNoisyPreRoll.length + noteOffFrame
    );
    assert.ok(pilotDiag.recommendedGateDurationMs >= 500);
    console.log('  ✓ Test 3 passed: Release tail auto-decay, FFT sync offset & DC-blocked pre-roll Noise Print');
  }

  // ── Test 4: Drum Hit-Name Maps (.txt, .json, .yaml + Manual Text Extractor) ──
  {
    const txtMap = parseDrumHitMapFile(
      `# Classic 808 subset\n36, Kick Drum\n38, Snare Acoustic\n42, Closed Hi-Hat, 1\n46, Open Hi-Hat, 1\n`,
      'tr808.txt'
    );
    assert.equal(txtMap.hits.length, 4);
    assert.equal(txtMap.hits[2].muteGroup, 1);

    const jsonMap = parseDrumHitMapFile(
      JSON.stringify({
        kitName: 'JSON Kit',
        defaultVelocities: [80, 127],
        hits: [
          { note: 'C1', name: 'Sub Kick' },
          { note: 38, name: 'Rim Snare', muteGroup: 2 },
        ],
      }),
      'kit.json'
    );
    assert.equal(jsonMap.kitName, 'JSON Kit');
    assert.equal(jsonMap.hits.length, 2);
    assert.equal(jsonMap.hits[0].midiNote, 24); // C1 = 24

    const yamlMap = parseDrumHitMapFile(
      `kitName: YAML Kit\nhits:\n  - note: 36\n    name: Kick YAML\n  - note: 42\n    name: Closed Hat\n    muteGroup: 1\n`,
      'kit.yaml'
    );
    assert.equal(yamlMap.kitName, 'YAML Kit');
    assert.equal(yamlMap.hits.length, 2);
    assert.equal(yamlMap.hits[1].muteGroup, 1);

    const manualExtracted = extractDrumMapFromManualTextDeterministic(
      `MIDI Implementation Table:\n36 - Bass Drum 1\n38 - Acoustic Snare\n42 - Closed Hi-Hat\n46 - Open Hi-Hat`
    );
    assert.equal(manualExtracted.hits.length, 4);
    assert.equal(manualExtracted.hits[2].muteGroup, 1, 'Closed Hi-Hat must auto-assign muteGroup 1');
    assert.equal(manualExtracted.hits[3].muteGroup, 1, 'Open Hi-Hat must auto-assign muteGroup 1');
    assert.ok(Object.keys(FACTORY_DRUM_MAP_PRESETS).length >= 3);
    console.log('  ✓ Test 4 passed: Drum Hit-Name Maps (.txt, .json, .yaml & Manual Text Extractor)');
  }

  // ── Test 5: Live MIDI Keyboard Capture (`LiveMidiCaptureTracker`) ──
  {
    const sr = 44100;
    const tracker = new LiveMidiCaptureTracker(sr, 1200);
    // Play C3 (48) at two velocities (55 and 118) and G3 (55) at velocity 100
    tracker.onNoteOn(48, 55, 1000);
    tracker.onNoteOff(48, 12000);
    tracker.onNoteOn(48, 118, 20000);
    tracker.onNoteOff(48, 32000);
    tracker.onNoteOn(55, 100, 40000);
    tracker.onNoteOff(55, 52000);

    const manifest = tracker.finalizeManifest(60000, 'Live Played Synth', true);
    assert.equal(manifest.mode, 'live_midi_capture');
    assert.equal(manifest.events.length, 3);
    const c3Events = manifest.events.filter((e) => e.midiNote === 48);
    assert.equal(c3Events.length, 2, 'Two velocities on C3 must become 2 velocity layers on C3');
    assert.equal(c3Events[0].lowVel, 1);
    assert.equal(c3Events[1].highVel, 127);
    assert.equal(manifest.events[0].lowKey, 0);
    assert.equal(manifest.events[manifest.events.length - 1].highKey, 127);
    console.log('  ✓ Test 5 passed: LiveMidiCaptureTracker passive keyboard capture & velocity/keybed normalization');
  }
}
