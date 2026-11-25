// ── Phase 25 suite / part01 — tests 1..3 (extractor + GM drum slicing) ──

import { assert, generateSyntheticDrumLoop, test } from './kit.ts';
import {
  extractFolderLoopsToCandidates,
  extractFolderFilesToCandidates,
} from '../../../src/core/batch/FolderBatchExtractor.ts';
import { sliceAudioBuffer } from '../../../src/core/dsp/AudioSlicerEngine.ts';

export function runPart01(): void {
  // 1. Loop candidate extraction
  test('extractFolderLoopsToCandidates creates individual candidates for each loop', () => {
    const dummyBuf = new ArrayBuffer(1024);
    const files = [
      { path: 'FunkBeat_120.wav', name: 'FunkBeat_120.wav', buffer: dummyBuf },
      { path: 'AcousticGroove.rx2', name: 'AcousticGroove.rx2', buffer: dummyBuf },
      { path: 'Notes.txt', name: 'Notes.txt', buffer: dummyBuf },
    ];

    const candidates = extractFolderLoopsToCandidates(files, { slicerProfile: 'drums', bpm: 120 });
    assert.equal(candidates.length, 2, 'Should only discover the 2 audio files, ignoring .txt');

    const c1 = candidates[0];
    assert.equal(c1.sourceType, 'auto-slicer');
    assert.equal(c1.slicerProfile, 'drums');
    assert.equal(c1.detectedCategory, 'Drums');

    const c2 = candidates[1];
    assert.equal(c2.sourceType, 'loop-rx2');
    assert.equal(c2.slicerProfile, 'drums');
  });

  // 2. extractFolderFilesToCandidates delegates in slicer mode
  test('extractFolderFilesToCandidates delegates to loop extraction when ingestionMode is slicer', () => {
    const dummyBuf = new ArrayBuffer(512);
    const files = [
      { path: 'Drums/BeatA.wav', name: 'BeatA.wav', buffer: dummyBuf },
      { path: 'Drums/BeatB.wav', name: 'BeatB.wav', buffer: dummyBuf },
    ];

    const candidates = extractFolderFilesToCandidates(files, {
      ingestionMode: 'slicer',
      slicerProfile: 'drums',
    });

    assert.equal(candidates.length, 2, 'Should create 2 independent candidates in slicer mode');
    assert.equal(candidates[0].sourceType, 'auto-slicer');
    assert.equal(candidates[1].sourceType, 'auto-slicer');
  });

  // 3. Audio Slicing to GM Drum Map
  test('sliceAudioBuffer slices drum loop and maps to General MIDI Drum keys', () => {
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

    const valid = res.slices.filter((s) => !s.isSilence);
    assert.ok(valid.length >= 2, 'Should detect at least 2 drum slices');
    assert.ok(valid[0].rootKey >= 35 && valid[0].rootKey <= 81, 'Root key must fall within GM Drum range (35..81)');
    assert.ok(res.midiFileBuffer.length > 0, 'Must generate Standard MIDI File buffer');
  });
}
