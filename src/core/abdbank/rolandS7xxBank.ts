// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Roland S-7xx / S-5xx -> .abdbank data-only block
// ─────────────────────────────────────────────────────────
// Clean-room: curvas matemáticas derivadas en ABDShared/Contracts/roland_s7xx_parameter_spec.json
// y offsets binarios verificados contra ROM SP-700 v1.12 e ISOs S-770.
// `measuredHardware: false`.

import type { McxPartialConfig } from './types.ts';

export const ROLAND_S7XX_ENGINE_TYPE = 'roland_s7xx_synth';
export const ROLAND_S7XX_SCHEMA_VERSION = 1;
export const ROLAND_S7XX_TOLERANCE = 'sin medir';

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

export function tvfToHz(panel: number): number {
  const norm = clamp(panel, 0, 127) / 127.0;
  return 20.0 * Math.pow(1000.0, norm);
}

export function hzToTvf(hz: number): number {
  if (!(hz > 20.0)) return 0;
  if (hz >= 20000.0) return 127;
  return clamp(Math.round(127.0 * Math.log(hz / 20.0) / Math.log(1000.0)), 0, 127);
}

export function rolandRateToMs(rate: number): number {
  const clamped = clamp(rate, 0, 127);
  return 4.0 * Math.pow(2.0, (127.0 - clamped) / 12.0);
}

export function msToRolandRate(ms: number): number {
  if (!(ms > 4.0)) return 127;
  return clamp(Math.round(127.0 - 12.0 * Math.log2(ms / 4.0)), 0, 127);
}

export interface RolandS7xxPartialInput {
  partialIndex?: number;
  name?: string;
  filterMode?: number;
  cutoff?: number;
  resonance?: number;
  cutoffKeyFollow?: number;
  tvfRates?: number[];
  tvfLevels?: number[];
  tvaRates?: number[];
  tvaLevels?: number[];
  lfo?: {
    waveform?: number;
    rate?: number;
    delay?: number;
    pitchDepth?: number;
    tvfDepth?: number;
    tvaDepth?: number;
    panDepth?: number;
  };
  smt?: Array<{
    sampleIndex: number;
    waveId?: string;
    velLow?: number;
    velHigh?: number;
    fadeLow?: number;
    fadeHigh?: number;
    pan?: number;
    level?: number;
  }>;
}

export interface RolandS7xxPatchInput {
  name?: string;
  hardwareGen?: 's7xx_16bit' | 's5xx_12bit';
  level?: number;
  pan?: number;
  coarseTune?: number;
  fineTune?: number;
  analogFeel?: number;
  priority?: number;
  partials: RolandS7xxPartialInput[];
}

export function extractRolandS7xxPhysicalPatch(
  rawPartial: RolandS7xxPartialInput,
): Partial<McxPartialConfig> {
  const filterMode = rawPartial.filterMode ?? 1;
  const filterType: 'lpf24' | 'bpf' | 'hpf' =
    filterMode === 2 ? 'bpf' : filterMode === 3 ? 'hpf' : 'lpf24';
  const filterModel: McxPartialConfig['filterModel'] =
    filterMode === 0 ? undefined : 'roland_tvf_zdf';

  const tvaRates = rawPartial.tvaRates ?? [127, 80, 60, 70];
  const tvaLevels = rawPartial.tvaLevels ?? [127, 110, 90];

  return {
    cutoffHz: tvfToHz(rawPartial.cutoff ?? 127),
    resonance: clamp((rawPartial.resonance ?? 0) / 127.0, 0, 1),
    filterModel: filterModel as McxPartialConfig['filterModel'],
    filterType,
    ampEnv4T4L: {
      t1Ms: rolandRateToMs(tvaRates[0] ?? 127),
      t2Ms: rolandRateToMs(tvaRates[1] ?? 80),
      t3Ms: rolandRateToMs(tvaRates[2] ?? 60),
      t4Ms: rolandRateToMs(tvaRates[3] ?? 70),
      l0: 0.0,
      l1: clamp((tvaLevels[0] ?? 127) / 127.0, 0, 1),
      l2: clamp((tvaLevels[1] ?? 110) / 127.0, 0, 1),
      l3: clamp((tvaLevels[2] ?? 90) / 127.0, 0, 1),
      l4: 0.0,
    },
  };
}

export function buildRolandS7xxBlock(patch: RolandS7xxPatchInput): Record<string, unknown> {
  return {
    engineTypeId: ROLAND_S7XX_ENGINE_TYPE,
    schemaVersion: ROLAND_S7XX_SCHEMA_VERSION,
    measuredHardware: false,
    tolerance: ROLAND_S7XX_TOLERANCE,
    hardwareGen: patch.hardwareGen ?? 's7xx_16bit',
    patchCommon: {
      name: patch.name ?? 'Roland S7xx Patch',
      level: clamp(patch.level ?? 127, 0, 127),
      pan: clamp(patch.pan ?? 0, -64, 63),
      coarseTune: clamp(patch.coarseTune ?? 0, -48, 48),
      fineTune: clamp(patch.fineTune ?? 0, -50, 50),
      analogFeel: clamp(patch.analogFeel ?? 0, 0, 127),
      priority: clamp(patch.priority ?? 1, 0, 1),
    },
    partials: patch.partials.map((p, idx) => ({
      partialIndex: p.partialIndex ?? idx,
      name: p.name ?? `Partial_${idx + 1}`,
      filterMode: clamp(p.filterMode ?? 1, 0, 3),
      cutoff: clamp(p.cutoff ?? 127, 0, 127),
      resonance: clamp(p.resonance ?? 0, 0, 127),
      cutoffKeyFollow: clamp(p.cutoffKeyFollow ?? 100, 0, 200),
      tvfRates: (p.tvfRates ?? [127, 80, 60, 70]).slice(0, 4).map((v) => clamp(v, 0, 127)),
      tvfLevels: (p.tvfLevels ?? [127, 100, 80, 0]).slice(0, 4).map((v) => clamp(v, 0, 127)),
      tvaRates: (p.tvaRates ?? [127, 80, 60, 70]).slice(0, 4).map((v) => clamp(v, 0, 127)),
      tvaLevels: (p.tvaLevels ?? [127, 110, 90]).slice(0, 3).map((v) => clamp(v, 0, 127)),
      lfo: {
        waveform: clamp(p.lfo?.waveform ?? 0, 0, 7),
        rate: clamp(p.lfo?.rate ?? 45, 0, 127),
        delay: clamp(p.lfo?.delay ?? 0, 0, 127),
        pitchDepth: clamp(p.lfo?.pitchDepth ?? 0, -64, 63),
        tvfDepth: clamp(p.lfo?.tvfDepth ?? 0, -64, 63),
        tvaDepth: clamp(p.lfo?.tvaDepth ?? 0, -64, 63),
        panDepth: clamp(p.lfo?.panDepth ?? 0, -64, 63),
      },
      smt: (p.smt ?? []).slice(0, 4).map((s) => ({
        sampleIndex: s.sampleIndex,
        waveId: s.waveId ?? `w_${s.sampleIndex}`,
        velLow: clamp(s.velLow ?? 1, 1, 127),
        velHigh: clamp(s.velHigh ?? 127, 1, 127),
        fadeLow: clamp(s.fadeLow ?? 0, 0, 127),
        fadeHigh: clamp(s.fadeHigh ?? 0, 0, 127),
        pan: clamp(s.pan ?? 0, -64, 63),
        level: clamp(s.level ?? 127, 0, 127),
      })),
    })),
  };
}
