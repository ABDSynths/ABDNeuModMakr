// ─────────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 38 — kit compartido: fixtures, harness y re-exports.
// Las secciones viven en partNN.ts y el entry las lanza en el orden original.
// ─────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import {
  buildUnifiedSpectralSurface,
  detectSurfaceTopology,
  evaluateUnifiedSpectralSurface,
  extractModulationProfile,
  resolveAdaptiveSurfaceResolution,
} from '../../../src/core/dsp/UnifiedSpectralSurface.ts';
import {
  buildAxionikExpandedModel,
  type ExpandedSpectralSource,
} from '../../../src/core/expandedModelWriter.ts';
import {
  EXPECTED_RESYNATOR_ABI,
  fnv1aHex,
  renderResynatorWasm,
} from '../../../src/core/dsp/ResynatorV2Wasm.ts';
import { analyzeImportPreflight } from '../../../src/core/import/importPreflight.ts';
import { midiNoteToHz } from '../../../src/core/dsp/WavDecoder.ts';
import type {
  AxionikRegion,
  AxionikSpectralFrame,
  AxionikSpectralModel,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';

export { assert };
export {
  analyzeImportPreflight,
  buildAxionikExpandedModel,
  buildUnifiedSpectralSurface,
  detectSurfaceTopology,
  evaluateUnifiedSpectralSurface,
  EXPECTED_RESYNATOR_ABI,
  extractModulationProfile,
  fnv1aHex,
  midiNoteToHz,
  renderResynatorWasm,
  resolveAdaptiveSurfaceResolution,
};
export type { AxionikRegion, AxionikSpectralFrame, AxionikSpectralModel, ExpandedSpectralSource };

export function makeSyntheticSpectralModel(options: {
  f0Hz: number;
  partialCount?: number;
  frameCount?: number;
  brightHarmonics?: number;
  beatingRateHz?: number;
  beatingDepth?: number;
  slowAttack?: boolean;
  formantPeakBark?: number;
}): AxionikSpectralModel {
  const partialCount = options.partialCount ?? 64;
  const frameCount = options.frameCount ?? 32;
  const brightHarmonics = options.brightHarmonics ?? 24;
  const beatingRate = options.beatingRateHz ?? 0;
  const beatingDepth = options.beatingDepth ?? 0;
  const peakBark = options.formantPeakBark ?? 8;

  const frames: AxionikSpectralFrame[] = [];
  for (let t = 0; t < frameCount; t++) {
    const timeSec = t * 0.04;
    const env = options.slowAttack
      ? Math.min(1, t / Math.max(1, frameCount * 0.45))
      : t === 0
        ? 0.4
        : Math.exp(-t * 0.03);
    const beatMod =
      beatingRate > 0 ? 1 + beatingDepth * Math.sin(2 * Math.PI * beatingRate * timeSec) : 1;

    const amps = new Array<number>(partialCount).fill(0);
    const offsets = new Array<number>(partialCount).fill(0);
    const bandwidths = new Array<number>(partialCount).fill(0.03);

    for (let k = 0; k < Math.min(partialCount, brightHarmonics); k++) {
      amps[k] = (0.5 / Math.pow(k + 1, 0.85)) * env * beatMod;
    }

    const formantEnvelopeDb = new Array<number>(24).fill(-45);
    for (let b = 0; b < 24; b++) {
      formantEnvelopeDb[b] = -12 - Math.abs(b - peakBark) * 2.5;
    }
    const residualBandsDb = new Array<number>(24).fill(-68);

    frames.push({
      amps,
      offsets,
      f0Hz: options.f0Hz,
      timeSec,
      bandwidths,
      formantEnvelopeDb,
      residualBandsDb,
    });
  }

  return {
    partialCount,
    frameCount,
    frames,
  };
}

/** Resultado acumulado de las secciones: el entry imprime el resumen final. */
const stats = { passed: 0, failed: 0 };

export function recordPass(name: string): void {
  console.log(`  [PASS] ${name}`);
  stats.passed++;
}

export function recordFail(name: string, err: unknown): void {
  console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
  stats.failed++;
}

export function runTest(name: string, fn: () => void): void {
  try {
    fn();
    recordPass(name);
  } catch (err) {
    recordFail(name, err);
  }
}

export function summary(): { passed: number; failed: number } {
  return { passed: stats.passed, failed: stats.failed };
}
