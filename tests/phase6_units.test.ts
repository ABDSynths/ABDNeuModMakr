// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 6 Verification Suite
// Unit tests for the modules extracted during P1.1 / DRY /
// App-shell splits. Pure modules are tested directly;
// ImportHandlers / MenuActions are tested through mock
// contexts (no DOM required).
// Covers:
//   src/core/dsp/DspMath.ts
//   src/core/sessionHistory.ts
//   src/core/sampleNaming.ts
//   src/core/sessionFactory.ts
//   src/core/waveforms.ts
//   src/core/audioPreview.ts
//   src/app/importHandlers.ts (loadSampleFileIntoZone)
//   src/app/menuActions.ts (navbar handlers, undo/redo)
//
// Cada `partNN` agrupa las secciones desde NN: las unidades
// sueltas de 19–51 líneas comparten módulo (01 = 1–4, 05 = 5–6,
// 09 = 9–10) para no dejar una decena de ficheros de una sección.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase6Units/part01.ts';
import { runPart05 } from './suites/phase6Units/part05.ts';
import { runPart07 } from './suites/phase6Units/part07.ts';
import { runPart08 } from './suites/phase6Units/part08.ts';
import { runPart09 } from './suites/phase6Units/part09.ts';
import { runPart11 } from './suites/phase6Units/part11.ts';
import { runPart12 } from './suites/phase6Units/part12.ts';
import { runPart13 } from './suites/phase6Units/part13.ts';
import { runPart14 } from './suites/phase6Units/part14.ts';
import { runPart15a } from './suites/phase6Units/part15a.ts';
import { runPart15b } from './suites/phase6Units/part15b.ts';
import { runPart16a } from './suites/phase6Units/part16a.ts';
import { runPart16b } from './suites/phase6Units/part16b.ts';
import { runPart17 } from './suites/phase6Units/part17.ts';
import { runPart18 } from './suites/phase6Units/part18.ts';
import { runPart19 } from './suites/phase6Units/part19.ts';
import { runPart20 } from './suites/phase6Units/part20.ts';

const PARTS: Array<() => Promise<unknown>> = [
  runPart01,
  runPart05,
  runPart07,
  runPart08,
  runPart09,
  runPart11,
  runPart12,
  runPart13,
  runPart14,
  () => runPart15a().then(({ zipEntries }) => runPart15b(zipEntries)),
  runPart16a,
  runPart16b,
  runPart17,
  runPart18,
  runPart19,
  runPart20,
];

async function runPhase6Tests(): Promise<void> {
  console.log('=== ABDNeuModMakr Phase 6 Verification Suite (extracted modules) ===');
  for (const part of PARTS) await part();
  console.log('=== ALL PHASE 6, 7, 8, 9, 13, 14, 17 & 18 TESTS PASSED ===');
}

runPhase6Tests().catch((err) => {
  console.error('Phase 6 test failed:', err);
  process.exit(1);
});
