// ─────────────────────────────────────────────────────────
// ABDNeuModMakr & @abdsynths/shared — Fase 32.4 (Bloque 2B) Test Suite
//
// Verifies full round-trip (export -> import -> verify) on:
// 1. Waldorf Quantum / Iridium (.qpat patch + sample map)
// 2. Teenage Engineering OP-XY (patch.json in .preset / .zip)
// 3. Elektron Tonverk (.tvpst / elmulti in .zip)
// 4. Expert Sleepers Disting EX (.dexpreset in .zip)
// 5. Sequential Prophet X / XL (.grp in .zip)
// 6. Isla Instruments S2400 (.kit in .zip)
// 7. Korg Modern Multisample (.korgmultisample in .zip)
// 8. Groove Synthesis 3rd Wave (.3wv in .zip)
// 9. Roland Zen-Core / SP-404MKII / MC-707 (.svz in .zip)
// 10. Universal sampler dispatcher & Zip extractor transparent detection
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase32FormatsBlock2b/part01.ts';
import { runPart02 } from './suites/phase32FormatsBlock2b/part02.ts';
import { passed, failed } from './suites/phase32FormatsBlock2b/kit.ts';

console.log('=== Fase 32.4 (Bloque 2B) — Hardware Moderno Adicional & Trackers Round-Trip ===');

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
  runPart02,
];

for (const part of PARTS) await part();

console.log(`\nFase 32.4 (Bloque 2B) Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);