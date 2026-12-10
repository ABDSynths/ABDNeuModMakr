// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S5000/S6000 -> .abdbank data-only block
// ─────────────────────────────────────────────────────────
// Clean-room: derivamos valores de usuario desde el .AKP (RIFF APRG) y los
// dejamos viajar dentro del manifest.json canónico. No copiamos bytes, curvas
// ni presets de la ROM. Las curvas al dominio físico siguen viviendo en
// ABDShared/AkaiS56Curves; aquí solo se normalizan rangos de control.

import type { AkpProgram, AkpZone } from '@abdsynths/shared/formats/sampler/AkaiAkpFormat.ts';
import type { McxPartialConfig } from './types.ts';
import { decodeWav } from '../dsp/WavDecoder.ts';

export const AKAI_S56_ENGINE_TYPE = 'akai_s56_synth';
export const AKAI_S56_LOOP_GUARD_FRAMES = 15;
export const AKAI_S56_MAX_ZONES = 99;
export const AKAI_S56_MIN_NOTE = 21;
export const AKAI_S56_MAX_NOTE = 127;
export const AKAI_S56_TOLERANCE = 0.10;

export interface AkaiS56ZoneMeta {
  index: number;
  waveId: string;
  lowKey: number;
  highKey: number;
  rootKey: number;
  lowVel: number;
  highVel: number;
  fineCents: number;
  playbackMode: number;
  muteGroup: number;
  loopStart?: number;
  loopEnd?: number;
}

export interface AkaiS56BankBlock {
  engineTypeId: typeof AKAI_S56_ENGINE_TYPE;
  schemaVersion: 1;
  loopGuardFrames: typeof AKAI_S56_LOOP_GUARD_FRAMES;
  stateJson: string;
  zones: AkaiS56ZoneMeta[];
  provenance: {
    sourceFormat: 'akai_akp';
    measuredHardware: false;
    tolerance: number;
  };
}

/** Los 46 parámetros del contrato, en el orden de AkaiS56Core.h. */
const PARAM_DEFAULTS: ReadonlyArray<readonly [string, number]> = [
  ['rootNote', 60], ['tuneFine', 64], ['playbackMode', 1], ['loopStart', 0],
  ['loopEnd', 1023], ['loopGuardFrames', 15], ['cutoffFreq', 70], ['resonance', 25],
  ['filterType', 0], ['filterKeyTrack', 100], ['ampAttack', 5], ['ampDecay', 35],
  ['ampSustain', 80], ['ampRelease', 30], ['filtAttack', 5], ['filtDecay', 35],
  ['filtSustain', 50], ['filtRelease', 30], ['auxAttack', 5], ['auxDecay', 35],
  ['auxSustain', 50], ['auxRelease', 30], ['lfo1Rate', 30], ['lfo1Depth', 0],
  ['lfo1Delay', 0], ['lfo1Sync', 0], ['lfo1Retrigger', 0], ['lfo2Rate', 30],
  ['lfo2Depth', 0], ['lfo2Delay', 0], ['lfo2Sync', 0], ['lfo2Retrigger', 0],
  ['reverbType', 2], ['reverbDecay', 50], ['reverbLevel', 0], ['reverbPan', 50],
  ['reverbPreDelay', 0], ['delayType', 0], ['delayTime', 35], ['delayFeedback', 30],
  ['chorusType', 0], ['chorusRate', 30], ['chorusDepth', 25], ['fx1Send', 0],
  ['fx2Send', 0], ['pitchBend', 64],
];

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Number.isFinite(value) ? value : lo));
}

function note(value: number): number {
  return Math.round(clamp(value, AKAI_S56_MIN_NOTE, AKAI_S56_MAX_NOTE));
}

/** 0=No Loop/One shot, 2=Loop in rel, 3=Loop until rel, 4/6=As Sample. */
export function mapPlaybackMode(mode: number): number {
  if (mode === 3) return 2;
  if (mode === 2 || mode === 4 || mode === 6) return 1;
  return 0;
}

/** filterMode de Akai (0/1 LP, 3 BP, 6/7 HP) -> LPF/BPF/HPF del motor. */
export function mapFilterType(mode: number): number {
  if (mode === 3) return 1;
  if (mode === 6 || mode === 7) return 2;
  return 0;
}

function findWaveId(name: string, map: Map<string, string>): string | undefined {
  const withExt = name.toLowerCase().endsWith('.wav') ? name : `${name}.wav`;
  return map.get(withExt) ?? map.get(name) ?? map.get(withExt.toLowerCase());
}

/** Construye hasta 99 zonas: keygroup × capa de velocidad. El exceso no se calla: se descarta. */
export function mapAkpZones(
  program: AkpProgram,
  sampleNameToWaveId: Map<string, string>
): { zones: AkaiS56ZoneMeta[]; skipped: number } {
  const zones: AkaiS56ZoneMeta[] = [];
  let skipped = 0;
  for (const kg of program.keygroups) {
    for (const z of kg.zones) {
      const waveId = findWaveId(z.sampleName, sampleNameToWaveId);
      if (zones.length >= AKAI_S56_MAX_ZONES || !waveId) {
        ++skipped;
        continue;
      }
      const lowKey = note(kg.lowKey);
      const highKey = Math.max(lowKey, note(kg.highKey));
      zones.push({
        index: zones.length,
        waveId,
        lowKey,
        highKey,
        rootKey: Math.round((lowKey + highKey) / 2),
        lowVel: Math.round(clamp(z.lowVel, 1, 127)),
        highVel: Math.round(clamp(Math.max(z.highVel, z.lowVel), 1, 127)),
        fineCents: clamp((kg.fineTune || 0) + (z.fineTune || 0), -100, 100),
        playbackMode: mapPlaybackMode(z.playbackMode),
        muteGroup: Math.round(clamp(kg.muteGroup || 0, 0, 127)),
      });
    }
  }
  return { zones, skipped };
}

/** Primer keygroup/zona = parámetros globales del preset. El resto viaja por zonas. */
export function mapAkpStateJson(program: AkpProgram, zones: AkaiS56ZoneMeta[]): string {
  const kg = program.keygroups[0];
  const kgZone: AkpZone | undefined = kg?.zones[0];
  const values = new Map(PARAM_DEFAULTS.map(([key, value]) => [key, value]));
  const set = (key: string, value: number): void => { values.set(key, value); };

  if (kg) {
    set('rootNote', zones[0]?.rootKey ?? note((kg.lowKey + kg.highKey) / 2));
    set('tuneFine', Math.round(clamp(64 + ((program.fineTune + kg.fineTune) * 63) / 50, 0, 127)));
    set('cutoffFreq', clamp(kg.filterCutoff, 0, 100));
    set('resonance', clamp(Math.round((kg.filterResonance * 100) / 12), 0, 100));
    set('filterType', mapFilterType(kg.filterMode));
    set('filterKeyTrack', clamp(kg.filterKeyTrack || 0, 0, 100));
    set('ampAttack', clamp(kg.ampAttack, 0, 100));
    set('ampDecay', clamp(kg.ampDecay, 0, 100));
    set('ampSustain', clamp(kg.ampSustain, 0, 100));
    set('ampRelease', clamp(kg.ampRelease, 0, 100));
    set('filtAttack', clamp(kg.filtAttack, 0, 100));
    set('filtDecay', clamp(kg.filtDecay, 0, 100));
    set('filtSustain', clamp(kg.filtSustain, 0, 100));
    set('filtRelease', clamp(kg.filtRelease, 0, 100));
  }
  if (zones[0]) set('playbackMode', zones[0].playbackMode);
  if (kgZone) {
    set('level', clamp((kgZone.zoneLevel + 100) / 200, 0, 1));
    set('pan', clamp(kgZone.pan / 50, -1, 1));
  }

  const parts = ['"version":1', '"preset":"akai_s56_import"'];
  for (const [key, value] of values) parts.push(`${JSON.stringify(key)}:${Number(value.toFixed(4))}`);
  for (const [key, value] of [['level', 1], ['pan', 0]] as const) {
    if (!values.has(key)) parts.push(`${JSON.stringify(key)}:${value}`);
  }
  return `{${parts.join(',')}}`;
}

export function buildAkaiS56Block(
  program: AkpProgram,
  sampleNameToWaveId: Map<string, string>
): AkaiS56BankBlock {
  const { zones } = mapAkpZones(program, sampleNameToWaveId);
  return {
    engineTypeId: AKAI_S56_ENGINE_TYPE,
    schemaVersion: 1,
    loopGuardFrames: AKAI_S56_LOOP_GUARD_FRAMES,
    stateJson: mapAkpStateJson(program, zones),
    zones,
    provenance: {
      sourceFormat: 'akai_akp',
      measuredHardware: false,
      tolerance: AKAI_S56_TOLERANCE,
    },
  };
}

/** S5000/S6000 trabajan a 44,1 o 48 kHz; cualquier otra tasa se rechaza, no se re-muestrea aquí. */
export function assertAkaiSampleRates(buffers: Map<string, ArrayBuffer>): void {
  for (const [name, buffer] of buffers) {
    const rate = decodeWav(buffer).sampleRate;
    if (rate !== 44100 && rate !== 48000) {
      throw new Error(`Akai source sample '${name}' is ${rate} Hz; expected 44100 or 48000 Hz`);
    }
  }
}

/**
 * Extrae parámetros físicos canónicos (Hz, ms, factores normalizados) desde un AkpProgram
 * para que viajen en los parciales universales de .abdbank, permitiendo que cualquier otro
 * motor (E-mu, Roland JV, etc.) los reproduzca fielmente a través de sus curvas inversas.
 */
export function extractAkaiS56PhysicalPatch(program: AkpProgram): Partial<McxPartialConfig> {
  const kg = program.keygroups[0];
  const clamp01 = (v: number): number => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  const cutoffFreqNorm = clamp01((kg?.filterCutoff ?? 70) / 100);
  const cutoffHz = Math.round(20 * Math.pow(1000, cutoffFreqNorm));
  const resoNorm = clamp01((kg?.filterResonance ?? 2) / 12);
  const resonance = Number((0.7 + 19.3 * resoNorm * resoNorm).toFixed(2));

  // Tiempos de envolvente de Akai S56: 0.001 * exp(v * ln(20000)) segundos
  const envNormToMs = (val: number): number => {
    const v = clamp01(val / 100);
    return Math.round(1000 * 0.001 * Math.pow(20000, v));
  };

  const aMs = envNormToMs(kg?.ampAttack ?? 5);
  const dMs = envNormToMs(kg?.ampDecay ?? 35);
  const sLev = clamp01((kg?.ampSustain ?? 80) / 100);
  const rMs = envNormToMs(kg?.ampRelease ?? 30);

  const filterType = mapFilterType(kg?.filterMode ?? 0);
  const fType: 'lpf24' | 'bpf' | 'hpf' = filterType === 1 ? 'bpf' : (filterType === 2 ? 'hpf' : 'lpf24');

  return {
    cutoffHz,
    resonance,
    filterModel: 'roland_tc6116_tvf',
    filterType: fType,
    ampEnv4T4L: {
      t1Ms: Math.max(1, aMs),
      t2Ms: Math.max(1, dMs),
      t3Ms: Math.max(1, dMs * 2),
      t4Ms: Math.max(1, rMs),
      l1: 1.0,
      l2: Number(sLev.toFixed(2)),
      l3: Number(sLev.toFixed(2)),
    },
  };
}
