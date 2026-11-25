// ─────────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 38: Unified Continuous Spectral Surface Tests
// Verifies:
//   1. Topology detection: Piano / Tuned Percussive Bottles (`melodic_surface`)
//      vs Unpitched Bottle Collection / Drum Kit (`drum_kit_surface`).
//   2. Content-adaptive resolution sizing (`compact`, `standard`, `hd`, `ultra-hd`)
//      and manual complexity levels (1..10).
//   3. Detuned oscillator beating / PWM modulation extraction & bilinear interpolation.
//   4. Attack shortening (`attackShorten01`) and infinite release extension (`releaseExtendSec`).
//   5. Single-file `AxionikExpandedModel` integration (`unifiedSurface`).
// ─────────────────────────────────────────────────────────────
// Las secciones viven en `tests/suites/unifiedSpectralSurface/` (kit + 5
// parciales, todos < 200 L). El entry las lanza en el orden original y el
// resumen sigue saliendo del harness compartido.

import { summary } from './suites/unifiedSpectralSurface/kit.ts';
import { runPart01 } from './suites/unifiedSpectralSurface/part01.ts';
import { runPart02 } from './suites/unifiedSpectralSurface/part02.ts';
import { runPart03 } from './suites/unifiedSpectralSurface/part03.ts';
import { runPart04 } from './suites/unifiedSpectralSurface/part04.ts';
import { runPart05 } from './suites/unifiedSpectralSurface/part05.ts';

console.log('\nFase 38 — Unified Continuous Spectral Surface Verification\n');

runPart01();
runPart02();
runPart03();
runPart04();
await runPart05();

const { passed, failed } = summary();
console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
