// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 11 Expanded Model v2 (Fase 11.5)
//
// Writer `buildAxionikExpandedModel` + preflight
// `preflightExpandedModelForAxionik` + integración en la cápsula
// (`05_extended_model/axionik-expanded.json`) contra el contrato
// `@abdsynths/shared/contracts/axionikExpandedModel.ts`.
// Los 13 bloques viven en `tests/suites/phase11/` (kit + 6 parciales, todos
// < 200 L); este entry solo conserva el banner y el orden original.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase11/part01.ts';
import { runPart02 } from './suites/phase11/part02.ts';
import { runPart03 } from './suites/phase11/part03.ts';
import { runPart04 } from './suites/phase11/part04.ts';
import { runPart05 } from './suites/phase11/part05.ts';
import { runPart06 } from './suites/phase11/part06.ts';

async function runPhase11Tests(): Promise<void> {
  console.log('=== PHASE 11 EXPANDED MODEL V2 TESTS ===');
  await runPart01();
  await runPart02();
  await runPart03();
  await runPart04();
  await runPart05();
  await runPart06();
  console.log('=== ALL PHASE 11 EXPANDED MODEL TESTS PASSED ===');
}

runPhase11Tests().catch((err) => {
  console.error(err);
  process.exit(1);
});
