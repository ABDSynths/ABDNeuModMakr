// ── Phase 25 suite / part02 — tests 4..6 (chromatic, MIDI y preflight) ──

import { assert, generateSyntheticDrumLoop, test } from './kit.ts';
import { sliceAudioBuffer, buildMidiFileBuffer } from '../../../src/core/dsp/AudioSlicerEngine.ts';
import { buildBatchPreflightSummary } from '../../../src/core/batch/preflight.ts';
import type { BatchConfig, BatchModelCandidate } from '../../../src/core/batch/types.ts';

export function runPart02(): void {
  // 4. Audio Slicing to Chromatic Equidistant Keybed
  test('sliceAudioBuffer maps slices to chromatic equidistant keybed', () => {
    const sampleRate = 44100;
    const pcm = generateSyntheticDrumLoop(sampleRate, 1.0);

    const res = sliceAudioBuffer(pcm, sampleRate, {
      mode: 'chromatic',
      sensitivity: 70,
      silenceThresholdDb: -42,
      preRollMs: 3,
      postRollMs: 8,
      snapZeroCrossing: true,
      bpm: 120,
      gridDivision: '1/16',
      allowOverlap: false,
      chromaticBaseNote: 36,
    });

    const valid = res.slices.filter((s) => !s.isSilence);
    assert.ok(valid.length >= 2, 'Should detect at least 2 slices');
    assert.ok(valid[0].rootKey >= 0 && valid[0].rootKey <= 127, 'Root key must be a valid MIDI note');
    assert.ok(valid[0].lowKey <= valid[0].rootKey && valid[0].rootKey <= valid[0].highKey, 'Root key must be within zone bounds');
    assert.ok(valid[1].lowKey <= valid[1].rootKey && valid[1].rootKey <= valid[1].highKey, 'Root key must be within zone bounds');
  });

  // 5. Standard MIDI File Generation (.mid Type 0)
  test('buildMidiFileBuffer produces valid Standard MIDI Type 0 header and track', () => {
    const sampleRate = 44100;
    const pcm = generateSyntheticDrumLoop(sampleRate, 1.0);
    const res = sliceAudioBuffer(pcm, sampleRate, {
      mode: 'drums',
      sensitivity: 70,
      silenceThresholdDb: -42,
      preRollMs: 3,
      postRollMs: 8,
      snapZeroCrossing: true,
      bpm: 120,
      gridDivision: '1/16',
      allowOverlap: false,
      chromaticBaseNote: 36,
    });

    const midiBytes = buildMidiFileBuffer(res.slices.filter((s) => !s.isSilence), 120);
    assert.ok(midiBytes.length > 20, 'MIDI buffer must be non-empty');

    // Verify 'MThd' header
    const headerFourCC = String.fromCharCode(...midiBytes.slice(0, 4));
    assert.equal(headerFourCC, 'MThd', 'File must start with MThd header');

    // Verify 'MTrk' chunk
    const trackFourCC = String.fromCharCode(...midiBytes.slice(14, 18));
    assert.equal(trackFourCC, 'MTrk', 'File must contain MTrk track chunk');
  });

  // 6. Preflight summary includes AutoSlicer profile and groove MIDI
  test('buildBatchPreflightSummary reflects AutoSlicer execution profile', () => {
    const candidate: BatchModelCandidate = {
      id: 'slicer_test_1',
      name: 'Funk Beat',
      slug: 'funk_beat',
      sourceType: 'auto-slicer',
      sourceOrigin: 'FunkBeat.wav',
      zoneCount: 16,
      detectedSliceCount: 16,
      slicerProfile: 'drums',
      detectedCategory: 'Drums',
      suggestedParameterSet: 0,
      suggestedComplexity: 8,
      status: 'pending',
      progressPct: 0,
      files: [{ name: 'FunkBeat.wav', buffer: new ArrayBuffer(2048) }],
    };

    const config: BatchConfig = {
      targetFormat: 'dual',
      destination: 'axionikdb',
      destinationSublibrary: 'Default',
      complexityStrategy: 'auto',
      dspAlgorithm: 'legacy',
      autoAcousticClassification: true,
      ingestionMode: 'slicer',
      slicerProfile: 'drums',
      exportMidiPattern: true,
      stagePipelineVramSafety: true,
    };

    const summary = buildBatchPreflightSummary([candidate], config, {
      workingMode: 'extended',
      aiEngineLabel: 'Local Companion Bridge',
    });

    assert.equal(summary.totalDiscovered, 1);
    assert.ok(summary.executionProfile.slicerProfileLabel?.includes('DRUMS'));
    assert.equal(summary.executionProfile.grooveMidiEnabled, true);
    assert.equal(summary.models[0].isSlicer, true);
    assert.equal(summary.models[0].slicerProfile, 'drums');
  });
}
