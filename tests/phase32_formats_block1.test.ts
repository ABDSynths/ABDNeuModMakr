// ─────────────────────────────────────────────────────────
// ABDNeuModMakr & @abdsynths/shared — Fase 32.3 + 32.4 (Bloque 1) Test Suite
//
// Verifies:
// 1. Fase 32.3 parity on existing formats (SF2, SFZ, Decent Sampler, Bitwig .multisample, HALion .vstpreset)
//    preserving loops[], sampleStartFrame/sampleEndFrame, reversed, keyFade/velFade, pitchEnv, filterEnv, poles, muteGroup, keyswitchNote.
// 2. Fase 32.4 (Bloque 1) full read/write round-trip on the 6 new formats:
//    - Ableton Sampler / Simpler (.adv GZIP XML)
//    - Apple Logic EXS24 / Sampler (.exs binary SOBT)
//    - TAL-Sampler (.talsmpl XML)
//    - CWITEC TX16Wx (.txprog XML)
//    - Korg Trinity/Triton/M3/Pa (.KMP + .KSF + .KSC)
//    - MMA Downloadable Sounds Level 2 (.dls RIFF "DLS ")
// 3. FORMAT_CAPABILITIES_REGISTRY & evaluateFormatFidelity coverage for all 16 formats.
// ─────────────────────────────────────────────────────────

import { runPart01 } from './suites/phase32FormatsBlock1/part01.ts';
import { runPart02 } from './suites/phase32FormatsBlock1/part02.ts';
import { runPart03 } from './suites/phase32FormatsBlock1/part03.ts';
import { failed, passed } from './suites/phase32FormatsBlock1/kit.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
  runPart02,
  runPart03,
];

for (const part of PARTS) await part();

console.log(`\nFase 32.3 + 32.4 (Bloque 1) + UniversalAudio Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
