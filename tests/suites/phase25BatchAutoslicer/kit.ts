// ── Phase 25 suite / kit — harness, contadores y señal sintética ──

import assert from 'node:assert/strict';

export { assert };

let passed = 0;
let failed = 0;
const pendingPromises: Promise<void>[] = [];

// ── Synthetic Audio Helper ────────────────────────────────────

export function generateSyntheticDrumLoop(sampleRate = 44100, durationSec = 1.0): Float32Array {
  const total = Math.round(sampleRate * durationSec);
  const pcm = new Float32Array(total);

  // Transient 1: Kick at 0.05s
  const kickStart = Math.round(0.05 * sampleRate);
  for (let i = 0; i < 0.2 * sampleRate; i++) {
    const t = i / sampleRate;
    pcm[kickStart + i] = Math.sin(2 * Math.PI * 60 * Math.exp(-t * 20) * t) * Math.exp(-t * 15);
  }

  // Transient 2: Snare at 0.5s
  const snareStart = Math.round(0.5 * sampleRate);
  for (let i = 0; i < 0.2 * sampleRate; i++) {
    const t = i / sampleRate;
    pcm[snareStart + i] = (Math.sin(2 * Math.PI * 200 * t) * 0.4 + (Math.random() * 2 - 1) * 0.6) * Math.exp(-t * 20);
  }

  return pcm;
}

// ── Tests ─────────────────────────────────────────────────────

export function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const r = fn();
    if (r instanceof Promise) {
      pendingPromises.push(
        r
          .then(() => {
            console.log(`  [PASS] ${name}`);
            passed++;
          })
          .catch((err) => {
            console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
            failed++;
          })
      );
    } else {
      console.log(`  [PASS] ${name}`);
      passed++;
    }
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
    failed++;
  }
}

// ── Summary ───────────────────────────────────────────────────

/** Espera los tests async y emite el mismo resumen y exit code que la suite original. */
export function reportResults(): void {
  void Promise.all(pendingPromises).then(() => {
    console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
    if (failed > 0) process.exit(1);
  });
}
