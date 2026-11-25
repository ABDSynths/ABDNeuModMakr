// ─────────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 25: Batch AutoSlicer Test Suite
// Unit tests for loop candidate extraction, automatic slicing
// to GM Drum Map / Chromatic keybed, MIDI groove pattern generation,
// Time Capsule packaging, and stage-by-stage memory safety.
// ─────────────────────────────────────────────────────────────
//
// Los 13 tests viven en `tests/suites/phase25BatchAutoslicer/` (kit + 5
// parciales, todos < 200 L); este entry solo conserva el banner, el orden
// original y el resumen final.
// ─────────────────────────────────────────────────────────────

import { reportResults } from './suites/phase25BatchAutoslicer/kit.ts';
import { runPart01 } from './suites/phase25BatchAutoslicer/part01.ts';
import { runPart02 } from './suites/phase25BatchAutoslicer/part02.ts';
import { runPart03 } from './suites/phase25BatchAutoslicer/part03.ts';
import { runPart04 } from './suites/phase25BatchAutoslicer/part04.ts';
import { runPart05 } from './suites/phase25BatchAutoslicer/part05.ts';

console.log('\nPhase 25 — Batch AutoSlicer & Memory Safety Verification\n');

runPart01();
runPart02();
runPart03();
runPart04();
runPart05();

reportResults();
