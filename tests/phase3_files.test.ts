// ─────────────────────────────────────────────────────────
// Phase 3 Verification Test Suite
// Tests PKZIP packaging, Import Samples vs Import by Name,
// Session JSON persistence, and .model / .zip UI Import & Export
// Los 6 bloques viven en `tests/suites/phase3Files/` (kit + 5 parciales,
// todos < 200 L); este entry conserva el banner, el orden original y el
// ciclo de vida de los dos pipelines.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase3Files/part01.ts';
import { runPart02 } from './suites/phase3Files/part02.ts';
import { runPart03 } from './suites/phase3Files/part03.ts';
import { runPart04 } from './suites/phase3Files/part04.ts';
import { runPart05 } from './suites/phase3Files/part05.ts';

async function runPhase3Tests(): Promise<void> {
  console.log('=== Phase 3 Verification: ZIP Packaging, Import by Name, Session & .model Import ===\n');

  runPart01();
  const core = await runPart02();
  await runPart03(core);
  const core2 = await runPart04(core);
  await runPart05(core2);

  core.dispose();
  core2.dispose();
  console.log('\nALL PHASE 3 TESTS PASSED SUCCESSFULLY!');
}

runPhase3Tests().catch((err) => {
  console.error(err);
  process.exit(1);
});
