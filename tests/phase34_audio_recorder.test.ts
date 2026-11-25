// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 34: Audio Recorder, Silence Detector,
// Noise Print Selection & DSP/AI Enhancement Test Suite
// ─────────────────────────────────────────────────────────

import { assertAiEnhanceWithoutNoisePrint } from './suites/phase34AudioEnhance/noisePrintGuard.ts';
import { runPart01 } from './suites/phase34Audio/part01.ts';

const PARTS: ReadonlyArray<() => Promise<void>> = [
  runPart01,
];

async function runPhase34Tests(): Promise<void> {
  console.log('=== PHASE 34: AUDIO RECORDER, SILENCE TRIM, NOISE PRINT & AI ENHANCE TESTS ===');
  const sr = 48000;
  for (const part of PARTS) await part();
  await assertAiEnhanceWithoutNoisePrint(sr);
  console.log('=== ALL PHASE 34 TESTS PASSED ===');
}

runPhase34Tests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
