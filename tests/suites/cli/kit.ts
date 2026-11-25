// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI Test Suite — Shared Test Kit
// ─────────────────────────────────────────────────────────

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { synthesizeDemoWav } from '../../../src/core/dsp/WavDecoder.ts';

export function makeCliTestDir(prefix = 'nmm_test_'): string {
  const dir = join(tmpdir(), `${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function cleanCliTestDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup race
  }
}

export function createTestSampleWav(
  dir: string,
  fileName = 'sample.wav',
  note = 60,
  durationSec = 0.5
): string {
  const wavBuf = synthesizeDemoWav('strings', note, 44100, durationSec);
  const outPath = join(dir, fileName);
  writeFileSync(outPath, Buffer.from(wavBuf));
  return outPath;
}
