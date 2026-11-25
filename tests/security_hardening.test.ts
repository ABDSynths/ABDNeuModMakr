// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Security Hardening Regression Suite (S2–S6)
// SSRF, cotas de sesión/cover, bank restore, Zip-Slip, Bridge URL,
// sourceUrl allowlist, sublibrary names, fetch timeouts, bridge CSRF.
//
// Las 24 partes corren EN SECUENCIA. Lanzadas a la vez competían entre sí por
// CPU y memoria (una bomba SFZ de 1,7 GB y un parse de 190k zonas en vuelo
// mientras otra parte medía su coste) y entrelazaban el log; una detrás de
// otra cada parte tiene la máquina entera. Un fallo NO corta el run: se
// acumulan los de todas las partes y al final se resumen por número de parte,
// de modo que una sola pasada muestra todas las regresiones.
// ─────────────────────────────────────────────────────────

import { runSecurityTests } from './suites/securityHardening/part01.ts';
import { runSecurityTestsPart2, runSecurityTestsPart3 } from './suites/securityHardening/part02.ts';
import { runSecurityTestsPart4 } from './suites/securityHardening/part03.ts';
import { runSecurityTestsPart5, runSecurityTestsPart6 } from './suites/securityHardening/part04.ts';
import { runSecurityTestsPart7, runSecurityTestsPart8, runSecurityTestsPart9 } from './suites/securityHardening/part05.ts';
import { runSecurityTestsPart10, runSecurityTestsPart11 } from './suites/securityHardening/part06.ts';
import { runSecurityTestsPart12, runSecurityTestsPart13 } from './suites/securityHardening/part07.ts';
import { runSecurityTestsPart14, runSecurityTestsPart15 } from './suites/securityHardening/part08.ts';
import { runSecurityTestsPart16, runSecurityTestsPart17 } from './suites/securityHardening/part09.ts';
import { runSecurityTestsPart18, runSecurityTestsPart19 } from './suites/securityHardening/part10.ts';
import { runSecurityTestsPart20 } from './suites/securityHardening/part11.ts';
import { runSecurityTestsPart21 } from './suites/securityHardening/part12.ts';
import { runSecurityTestsPart22 } from './suites/securityHardening/part13.ts';
import { runSecurityTestsPart23 } from './suites/securityHardening/part14.ts';
import { runSecurityTestsPart24 } from './suites/securityHardening/part15.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runSecurityTests, runSecurityTestsPart2, runSecurityTestsPart3, runSecurityTestsPart4,
  runSecurityTestsPart5, runSecurityTestsPart6, runSecurityTestsPart7, runSecurityTestsPart8,
  runSecurityTestsPart9, runSecurityTestsPart10, runSecurityTestsPart11, runSecurityTestsPart12,
  runSecurityTestsPart13, runSecurityTestsPart14, runSecurityTestsPart15, runSecurityTestsPart16,
  runSecurityTestsPart17, runSecurityTestsPart18, runSecurityTestsPart19, runSecurityTestsPart20,
  runSecurityTestsPart21, runSecurityTestsPart22, runSecurityTestsPart23, runSecurityTestsPart24,
];

interface PartFailure {
  part: number;
  name: string;
  reason: string;
}

const failures: PartFailure[] = [];
for (const [index, run] of PARTS.entries()) {
  try {
    await run();
  } catch (err) {
    const part = index + 1;
    const reason = err instanceof Error ? err.message : String(err);
    failures.push({ part, name: run.name, reason });
    console.error(`[FAIL] security part ${part} (${run.name}): ${reason}`);
  }
}

if (failures.length > 0) {
  console.error(`\n=== SECURITY SUITE FAILURES: ${failures.length}/${PARTS.length} parts ===`);
  for (const { part, name, reason } of failures) {
    console.error(`  - part ${part} (${name}): ${reason}`);
  }
  process.exit(1);
}
console.log(`=== ALL SECURITY TESTS PASSED (${PARTS.length}/${PARTS.length} parts) ===`);
