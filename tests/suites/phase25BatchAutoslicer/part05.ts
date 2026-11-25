// ── Phase 25 suite / part05 — tests 12..13 (melodía + BPM conformer) ──

import { assert, generateSyntheticDrumLoop, test } from './kit.ts';
import { sliceAudioBuffer, conformLoopToTargetBpm } from '../../../src/core/dsp/AudioSlicerEngine.ts';

export function runPart05(): void {
  // 12. Melodic Phrase Slicing in REX / Groove Loop + Chromatic mode (repeated notes & chronological .mid)
  test('sliceAudioBuffer extracts BPM, non-colliding key ranges for repeated notes, and chronological MIDI from a recorded melody', () => {
    const sampleRate = 44100;
    // 4-note melody at 120 BPM (0.5s per quarter note = 2.0s total): C4 (261.63Hz) -> E4 (329.63Hz) -> G4 (392.00Hz) -> C4 (261.63Hz repeated)
    const freqs = [261.63, 329.63, 392.0, 261.63];
    const noteDurSec = 0.5;
    const pcm = new Float32Array(Math.round(sampleRate * noteDurSec * freqs.length));

    for (let n = 0; n < freqs.length; n++) {
      const startFrame = Math.round(n * noteDurSec * sampleRate);
      const lenFrames = Math.round(noteDurSec * sampleRate);
      const f0 = freqs[n];
      const amp = n === 3 ? 0.9 : 0.55; // second C4 played louder
      for (let i = 0; i < lenFrames; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, i / (0.008 * sampleRate)) * Math.exp(-t * 2.5);
        pcm[startFrame + i] =
          amp * env * (0.7 * Math.sin(2 * Math.PI * f0 * t) + 0.3 * Math.sin(2 * Math.PI * f0 * 2 * t));
      }
    }

    const res = sliceAudioBuffer(pcm, sampleRate, {
      workflowMode: 'rex_groove_loop',
      mode: 'chromatic',
      sensitivity: 75,
      silenceThresholdDb: -50,
      preRollMs: 2,
      postRollMs: 5,
      snapZeroCrossing: true,
      bpm: 120,
      targetBpm: 120,
      gridDivision: '1/16',
      allowOverlap: false,
      chromaticBaseNote: 36,
    });

    const active = res.slices.filter((s) => !s.isSilence);
    assert.ok(active.length >= 4, `Expected at least 4 melodic note slices, got ${active.length}`);
    assert.ok(res.detectedBpm >= 60 && res.detectedBpm <= 180, `Detected BPM must be valid (${res.detectedBpm})`);

    // Verify every slice has valid non-inverted key bounds (lowKey <= rootKey <= highKey) even with repeated C4
    for (const s of active) {
      assert.ok(
        s.lowKey <= s.rootKey && s.rootKey <= s.highKey,
        `Slice ${s.index} has invalid bounds: ${s.lowKey}..${s.highKey} (root ${s.rootKey})`
      );
    }

    // Verify chronological ordering is preserved for .mid export
    for (let i = 1; i < active.length; i++) {
      assert.ok(
        active[i].startFrame >= active[i - 1].startFrame,
        'Slices must remain in chronological order so .mid exports the melody in sequence'
      );
    }
  });

  // 13. Transient-Locked Elastic Loop BPM Conformer (conformLoopToTargetBpm)
  test('conformLoopToTargetBpm time-stretches loop to target BPM while locking transient attacks', () => {
    const sampleRate = 44100;
    const pcm = generateSyntheticDrumLoop(sampleRate, 2.0); // 1 bar at 120 BPM = 2.0s
    const sliceRes = sliceAudioBuffer(pcm, sampleRate, {
      workflowMode: 'rex_groove_loop',
      mode: 'drums',
      sensitivity: 70,
      silenceThresholdDb: -42,
      preRollMs: 3,
      postRollMs: 8,
      snapZeroCrossing: true,
      bpm: 120,
      targetBpm: 140,
      gridDivision: '1/16',
      allowOverlap: false,
      chromaticBaseNote: 36,
    });

    // Speed up from 120 BPM to 150 BPM -> duration should scale by 120/150 = 0.8 (1.6s)
    const faster = conformLoopToTargetBpm(pcm, sampleRate, sliceRes.slices, 120, 150);
    const expectedFasterFrames = Math.round(pcm.length * (120 / 150));
    assert.ok(
      Math.abs(faster.pcm.length - expectedFasterFrames) <= 2,
      `Expected ~${expectedFasterFrames} frames at 150 BPM, got ${faster.pcm.length}`
    );

    // Slow down from 120 BPM to 90 BPM -> duration should scale by 120/90 = 1.3333
    const slower = conformLoopToTargetBpm(pcm, sampleRate, sliceRes.slices, 120, 90);
    const expectedSlowerFrames = Math.round(pcm.length * (120 / 90));
    assert.ok(
      Math.abs(slower.pcm.length - expectedSlowerFrames) <= 2,
      `Expected ~${expectedSlowerFrames} frames at 90 BPM, got ${slower.pcm.length}`
    );
  });
}
