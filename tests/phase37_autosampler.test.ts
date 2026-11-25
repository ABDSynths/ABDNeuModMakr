// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 37: Native MIDI AutoSampler Verification Suite
//
// Verifies end-to-end:
//   1. Spike 0 (`WebMidiAutoSamplerService`): Input/Output enumeration,
//      synthetic MIDI message dispatch, sustain pedal (`CC 64`) hold handling,
//      and `runMidiJitterSmokeTest`.
//   2. Step A (`autoSamplerDsp.ts` in `@abdsynths/shared`):
//      - `evaluateReleaseTailDecay` (`auto_decay` to noise floor vs `fixed_time`).
//      - `measureMidiToAudioLatency` & `findSampleAccurateSyncOffset` (Radix-2 FFT
//        spectral cross-correlation).
//      - `capturePreRollNoiseProfile` (mandatory `dcBlock` before `computeNoiseProfile`).
//      - All 5 velocity curves (`linear`, `high_precision`, `low_precision`,
//        `classic_neuron_2layer`, `manual_table`) covering `1..127` contiguously.
//      - `generateSweepSchedule` (startOctave, octaveCount, notesPerOctave 1/2/3/4/6/12,
//        contiguous `0..127` keybed ranges).
//   3. Drum Hit-Name Maps (`drumMapParser.ts`):
//      - `.txt`/`.csv`, `.json`, and `.yaml`/`.yml` parsing with `muteGroup`.
//      - `extractDrumMapFromManualTextDeterministic` (raw manual text extractor +
//        automatic hi-hat choke group).
//   4. Live MIDI Keyboard Capture (`LiveMidiCaptureTracker`):
//      - Passive capture of live played notes, velocity layer grouping, and
//        polyphonic overlap flagging.
//   5. Resume Interrupted Recording & Single-Cell Re-Take:
//      - `getPendingOrFailedEventIndices` and `appendResumedRecordingToManifest`.
//   6. Continuous-Take Cleaning + Deterministic Manifest Slicing + Sustain-Bounded
//      `AutoLoop` (`NoteOn..NoteOff`) + Analog Detune Compensation (`khiner/AutoSampler`)
//      + RIFF `atem` chunk persistence (`embedManifestInWavBytes` / `extractManifestFromWavBytes`).
//   7. Constant-Zoom Live Scrolling Waveform Window (`RecordingEngine.getRecentMonoSamples`).
// ─────────────────────────────────────────────────────────
//
// Los 8 bloques viven en `tests/suites/phase37Autosampler/` (4 parciales, todos
// < 200 L); este entry solo conserva el banner y el orden original.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase37Autosampler/part01.ts';
import { runPart02 } from './suites/phase37Autosampler/part02.ts';
import { runPart03 } from './suites/phase37Autosampler/part03.ts';
import { runPart04 } from './suites/phase37Autosampler/part04.ts';

console.log('Running Phase 37 Native MIDI AutoSampler Verification Suite...');

await runPart01();
runPart02();
runPart03();
await runPart04();

console.log('All Phase 37 Native MIDI AutoSampler tests passed!');
