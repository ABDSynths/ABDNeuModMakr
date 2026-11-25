// ─────────────────────────────────────────────────────────
// tests/phase47_copilot.test.ts
// Verification suite for Fase 47: Conversational Copilot & AI Architecture
// (SSRF safety, Cloud BYOK storage & migration, Anti-hallucination validation,
// XSS sanitization, Neuron tools execution & undo, and Cloud privacy).
// Los 7 casos viven en `tests/suites/phase47Copilot/` (entry por debajo de 200 L).
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase47Copilot/part01.ts';
import { runPart02 } from './suites/phase47Copilot/part02.ts';
import { runPart03 } from './suites/phase47Copilot/part03.ts';
import { runPart04 } from './suites/phase47Copilot/part04.ts';
import { runPart05 } from './suites/phase47Copilot/part05.ts';
import { runPart06 } from './suites/phase47Copilot/part06.ts';
import { runPart07 } from './suites/phase47Copilot/part07.ts';
import { failed, passed } from './suites/phase47Copilot/kit.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
  runPart02,
  runPart03,
  runPart04,
  runPart05,
  runPart06,
  runPart07,
];

console.log('Phase 47 — Conversational Copilot & AI Architecture Verification Suite\n');
for (const part of PARTS) await part();

console.log(`\nPhase 47 Verification: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
