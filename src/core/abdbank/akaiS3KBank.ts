// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S2000/S3000/S3000XL -> .abdbank data-only block
// ─────────────────────────────────────────────────────────
// Clean-room: la geometría y los dominios vienen de nuestro CDD
// (`ABDShared/Contracts/akai_s3k_parameter_spec.json`). El disco de prueba es
// sintético. No se copian bytes, tablas, curvas ni presets de la ROM. Las leyes
// físicas siguen sin medir en `ABDShared/AkaiS3KCurves`.
//
// Las posiciones de cabecera/registro de abajo son una CONVENCIÓN DEL
// CONVERTIDOR para el bloque nuestro, no una transcripción del formato Akai.
// Lo que no se sabe se declara: `measuredHardware: false`, `sin medir`.

import type { McxPartialConfig } from './types.ts';

export const AKAI_S3K_ENGINE_TYPE = 'akai_s3k_synth';
export const AKAI_S3K_SCHEMA_VERSION = 1;
export const AKAI_S3K_TOLERANCE = 'sin medir';
export const AKAI_S3K_BLOCK_SIZE = 0x2000;
export const AKAI_S3K_FAT_ENTRY_SIZE = 4;
export const AKAI_S3K_FAT_OFFSET = AKAI_S3K_BLOCK_SIZE;
export const AKAI_S3K_FAT_END = 0xffffffff;
export const AKAI_S3K_DIR_ENTRIES = 64;
export const AKAI_S3K_DIR_ENTRY_SIZE = 32;
export const AKAI_S3K_PROGRAM_TYPE = 0xf0;
export const AKAI_S3K_SAMPLE_TYPE = 0xf3;
export const AKAI_S3K_HEADER_SIZE = 192;
export const AKAI_S3K_KEYGROUP_SIZE = 192;
export const AKAI_S3K_MAX_KEYGROUPS = 99;
export const AKAI_S3K_ZONES = 4;
export const AKAI_S3K_ZONE_SIZE = AKAI_S3K_KEYGROUP_SIZE / AKAI_S3K_ZONES;
export const AKAI_S3K_LOOP_COUNT = 4;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
const u16 = (b: Uint8Array, at: number): number => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);
const u32 = (b: Uint8Array, at: number): number => ((u16(b, at) | (u16(b, at + 2) << 16)) >>> 0);
const s8 = (v: number): number => (v << 24) >> 24;
const bipolar = (wire: number, hi: number, extent: number): number => ((clamp(wire, 0, hi) / hi) * 2 - 1) * extent;
const centsFromWire = (wire: number): number => bipolar(wire, 99, 50);
const dbFromWire = (wire: number): number => (clamp(wire, 0, 99) / 99) * 96 - 96;
const panFromWire = (wire: number): number => bipolar(wire, 127, 1);

function readName(bytes: Uint8Array, at: number, size: number): string {
  let out = '';
  for (let i = 0; i < size; ++i) {
    const c = bytes[at + i] ?? 0;
    if (c === 0) break;
    out += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : ' ';
  }
  return out.trim().toUpperCase() || 'UNTITLED';
}

interface DirEntry { name: string; type: number; length: number; startBlock: number }

function readDirectory(bytes: Uint8Array): DirEntry[] {
  const entries: DirEntry[] = [];
  for (let i = 0; i < AKAI_S3K_DIR_ENTRIES; ++i) {
    const at = i * AKAI_S3K_DIR_ENTRY_SIZE;
    if (at + AKAI_S3K_DIR_ENTRY_SIZE > bytes.length) break;
    const type = bytes[at + 16] ?? 0;
    if (type !== AKAI_S3K_PROGRAM_TYPE && type !== AKAI_S3K_SAMPLE_TYPE) continue;
    entries.push({
      name: readName(bytes, at, 16),
      type,
      length: u32(bytes, at + 20),
      startBlock: u32(bytes, at + 24),
    });
  }
  return entries;
}

function readFileBytes(bytes: Uint8Array, entry: DirEntry): Uint8Array | undefined {
  const blocks = Math.floor(bytes.length / AKAI_S3K_BLOCK_SIZE);
  const out: number[] = [];
  const seen = new Set<number>();
  let block = entry.startBlock;
  while (block !== AKAI_S3K_FAT_END && block < blocks && !seen.has(block) && out.length < entry.length) {
    seen.add(block);
    const at = block * AKAI_S3K_BLOCK_SIZE;
    const take = Math.min(AKAI_S3K_BLOCK_SIZE, entry.length - out.length);
    for (let i = 0; i < take; ++i) out.push(bytes[at + i] ?? 0);
    block = u32(bytes, AKAI_S3K_FAT_OFFSET + block * AKAI_S3K_FAT_ENTRY_SIZE);
  }
  return out.length === entry.length ? Uint8Array.from(out) : undefined;
}

export interface AkaiS3KZoneSource {
  index: number;
  group: number;
  lowKey: number;
  highKey: number;
  velLow: number;
  velHigh: number;
  sampleName: string;
  sampleId: number;
  rootKey: number;
  fineCents: number;
  coarse: number;
  levelDb: number;
  pan: number;
  oneShot: boolean;
  playbackMode: number;
  loopIndex: number;
  loops: Array<{ start: number; end: number }>;
}

export interface AkaiS3KProgramSource {
  name: string;
  params: Record<string, number>;
  keygroups: Array<{
    index: number;
    lowKey: number;
    highKey: number;
    zones: AkaiS3KZoneSource[];
    params: Record<string, number>;
  }>;
}

export interface AkaiS3KZoneMeta extends AkaiS3KZoneSource {
  waveId: string;
}

export interface AkaiS3KBankBlock {
  engineTypeId: typeof AKAI_S3K_ENGINE_TYPE;
  schemaVersion: 1;
  calibration: { measured: false; tolerance: typeof AKAI_S3K_TOLERANCE };
  geometry: { keygroups: number; zonesPerKeygroup: number; voices: number; loops: number; timeStretch: false };
  stateJson: string;
  zones: AkaiS3KZoneMeta[];
  missingSamples: number;
  provenance: {
    sourceFormat: 'akai_s3k_disk' | 'akai_s3k_p3';
    measuredHardware: false;
    tolerance: typeof AKAI_S3K_TOLERANCE;
    copiedCoefficients: false;
  };
}

/** Los 43 parámetros globales del motor, en el orden del CDD. */
const GLOBAL_DEFAULTS: ReadonlyArray<readonly [string, number]> = [
  ['programNumber', 0], ['polyphony', 31], ['programLoudness', 80], ['programTune', 50],
  ['outputPort', 0], ['fx1Send', 0], ['fx2Send', 0], ['keygroupCount', 0],
  ['crossfadeEnable', 0], ['muteGroup', 0], ['filter1Enable', 1], ['filter2Enable', 0],
  ['pitchBendRange', 2], ['modWheelDepth', 0], ['aftertouchDepth', 0],
  ['lfo1Shape', 0], ['lfo1Rate', 30], ['lfo1Depth', 0], ['lfo1Delay', 0],
  ['lfo2Shape', 0], ['lfo2Rate', 30], ['lfo2Depth', 0], ['lfo2Delay', 0],
  ['masterLevel', 100], ['masterPan', 64],
  ['env1Attack', 5], ['env1Decay', 35], ['env1Sustain', 80], ['env1Release', 30],
  ['env2Attack', 5], ['env2Decay', 35], ['env2Sustain', 60], ['env2Release', 30],
  ['env3Attack', 5], ['env3Decay', 35], ['env3Sustain', 60], ['env3Release', 30],
  ['filter1Cutoff', 70], ['filter1Resonance', 25], ['filter1KeyTrack', 100],
  ['filter2Cutoff', 70], ['filter2Resonance', 25], ['filter2KeyTrack', 100],
];

export function isAkaiS3KImage(bytes: Uint8Array): boolean {
  if (bytes.length < 4 * AKAI_S3K_BLOCK_SIZE || bytes.length % AKAI_S3K_BLOCK_SIZE !== 0) return false;
  return readDirectory(bytes).some((e) => e.type === AKAI_S3K_PROGRAM_TYPE
    && e.length >= AKAI_S3K_HEADER_SIZE + AKAI_S3K_KEYGROUP_SIZE);
}

function parseProgramFile(file: Uint8Array, name: string): AkaiS3KProgramSource {
  const body = file.length - AKAI_S3K_HEADER_SIZE;
  if (body < AKAI_S3K_KEYGROUP_SIZE || body % AKAI_S3K_KEYGROUP_SIZE !== 0)
    throw new Error(`Akai S3K program "${name}" has no whole keygroups`);

  const count = Math.min(body / AKAI_S3K_KEYGROUP_SIZE, AKAI_S3K_MAX_KEYGROUPS);
  const header = file.subarray(0, AKAI_S3K_HEADER_SIZE);
  const params: Record<string, number> = Object.fromEntries(GLOBAL_DEFAULTS);
  params.programTune = clamp(header[32] ?? 50, 0, 99);
  params.programLoudness = clamp(header[33] ?? 80, 0, 99);
  params.outputPort = clamp(header[34] ?? 0, 0, 10);
  params.crossfadeEnable = (header[35] ?? 0) & 1;
  params.pitchBendRange = clamp(header[36] ?? 2, 0, 24);
  params.fx1Send = clamp(header[48] ?? 0, 0, 100);
  params.fx2Send = clamp(header[49] ?? 0, 0, 100);
  for (let env = 0; env < 3; ++env) {
    const at = 56 + env * 4;
    const keys = ['Attack', 'Decay', 'Sustain', 'Release'];
    for (let k = 0; k < 4; ++k)
      params[`env${env + 1}${keys[k]}`] = clamp(header[at + k] ?? params[`env${env + 1}${keys[k]}`], 0, 99);
  }
  params.keygroupCount = count;

  const keygroups: AkaiS3KProgramSource['keygroups'] = [];
  for (let g = 0; g < count; ++g) {
    const at = AKAI_S3K_HEADER_SIZE + g * AKAI_S3K_KEYGROUP_SIZE;
    const rec = file.subarray(at, at + AKAI_S3K_KEYGROUP_SIZE);
    const groupParams = {
      lowKey: clamp(rec[0] ?? 0, 0, 127),
      highKey: clamp(rec[1] ?? 127, rec[0] ?? 0, 127),
      tuneCents: centsFromWire(rec[2] ?? 49),
      levelDb: dbFromWire(rec[3] ?? 99),
      pan: panFromWire(rec[4] ?? 64),
      outputPort: clamp(rec[5] ?? 0, 0, 10),
      muteGroup: clamp(rec[6] ?? 0, 0, 99),
      crossfade: clamp((rec[7] ?? 0) / 99, 0, 1),
      envSelect: clamp(rec[8] ?? 0, 0, 2),
      filterSelect: clamp(rec[9] ?? 0, 0, 1),
    };
    const zones: AkaiS3KZoneSource[] = [];
    for (let z = 0; z < AKAI_S3K_ZONES; ++z) {
      const base = 16 + z * AKAI_S3K_ZONE_SIZE;
      const zone = rec.subarray(base, base + AKAI_S3K_ZONE_SIZE);
      const lowKey = clamp(zone[0] ?? 0, 0, 127);
      const velLow = clamp(zone[2] ?? 0, 0, 127);
      const loops: Array<{ start: number; end: number }> = [];
      for (let l = 0; l < AKAI_S3K_LOOP_COUNT; ++l)
        loops.push({ start: u16(zone, 16 + l * 4), end: u16(zone, 18 + l * 4) });
      zones.push({
        index: z, group: g, lowKey, highKey: clamp(zone[1] ?? 127, lowKey, 127),
        velLow, velHigh: clamp(zone[3] ?? 127, velLow, 127),
        sampleName: readName(zone, 32, 16), sampleId: u16(zone, 4),
        rootKey: clamp(zone[6] ?? 60, 0, 127), fineCents: centsFromWire(zone[7] ?? 49),
        coarse: clamp(s8(zone[8] ?? 0), -24, 24), levelDb: dbFromWire(zone[9] ?? 99),
        pan: panFromWire(zone[10] ?? 64), oneShot: ((zone[11] ?? 0) & 1) !== 0,
        playbackMode: clamp(zone[12] ?? 1, 0, 2),
        loopIndex: clamp(zone[13] ?? 0, 0, AKAI_S3K_LOOP_COUNT - 1), loops,
      });
    }
    keygroups.push({ index: g, lowKey: groupParams.lowKey, highKey: groupParams.highKey, zones, params: groupParams });
  }
  return { name, params, keygroups };
}

/** Imagen de disco: localiza el programa en el directorio y sigue su cadena FAT. */
export function parseAkaiS3KProgram(bytes: Uint8Array, programName?: string): AkaiS3KProgramSource {
  const dir = readDirectory(bytes).filter((e) => e.type === AKAI_S3K_PROGRAM_TYPE);
  const wanted = programName?.trim().toUpperCase();
  const entry = wanted ? dir.find((e) => e.name === wanted) : dir[0];
  if (!entry) throw new Error(`Akai S3K program "${programName ?? '0'}" not found`);
  const file = readFileBytes(bytes, entry);
  if (!file) throw new Error(`Akai S3K program "${entry.name}" has a broken FAT chain`);
  return parseProgramFile(file, entry.name);
}

/** Un `.P3` suelto es el mismo registro sin FAT: cabecera + keygroups completos. */
export function parseAkaiS3KProgramFile(bytes: Uint8Array, name = 'P3PROGRAM'): AkaiS3KProgramSource {
  return parseProgramFile(bytes, name);
}

function findWaveId(name: string, map: Map<string, string>): string {
  if (!name || name === 'UNTITLED') return '';
  const upper = name.toUpperCase();
  for (const key of [name, `${name}.wav`, upper, `${upper}.WAV`, upper.toLowerCase()]) {
    const found = map.get(key);
    if (found) return found;
  }
  return '';
}

function buildStateJson(program: AkaiS3KProgramSource): string {
  const values = new Map(Object.entries(program.params));
  const parts = ['"version":1', `"engine":${JSON.stringify(AKAI_S3K_ENGINE_TYPE)}`,
    `"preset":${JSON.stringify(`s3k_${program.name.toLowerCase()}`)}`];
  for (const [key, fallback] of GLOBAL_DEFAULTS)
    parts.push(`${JSON.stringify(key)}:${Number(clamp(values.get(key) ?? fallback, -1e6, 1e6).toFixed(4))}`);
  for (const group of program.keygroups) {
    const prefix = `kg${group.index}`;
    for (const [key, value] of Object.entries(group.params))
      parts.push(`${JSON.stringify(`${prefix}.${key}`)}:${Number(value.toFixed(4))}`);
    for (const zone of group.zones) {
      const z = `${prefix}.z${zone.index}`;
      const fields: Array<[string, number]> = [
        ['lowKey', zone.lowKey], ['highKey', zone.highKey], ['velLow', zone.velLow],
        ['velHigh', zone.velHigh], ['sampleId', zone.sampleId], ['rootKey', zone.rootKey],
        ['start', zone.loops[zone.loopIndex]?.start ?? 0], ['end', zone.loops[zone.loopIndex]?.end ?? 0],
        ['loopStart', zone.loops[zone.loopIndex]?.start ?? 0], ['loopEnd', zone.loops[zone.loopIndex]?.end ?? 0],
        ['loopIndex', zone.loopIndex], ['playbackMode', zone.playbackMode],
        ['oneShot', zone.oneShot ? 1 : 0], ['fineCents', zone.fineCents], ['coarse', zone.coarse],
        ['levelDb', zone.levelDb], ['pan', zone.pan], ['crossfadeIn', 0], ['crossfadeOut', 0],
      ];
      for (const [key, value] of fields)
        parts.push(`${JSON.stringify(`${z}.${key}`)}:${Number(value.toFixed(4))}`);
    }
  }
  return `{${parts.join(',')}}`;
}

export function buildAkaiS3KBlock(
  program: AkaiS3KProgramSource,
  sampleNameToWaveId: Map<string, string>,
  sourceFormat: 'akai_s3k_disk' | 'akai_s3k_p3' = 'akai_s3k_disk'
): AkaiS3KBankBlock {
  const zones: AkaiS3KZoneMeta[] = [];
  let missingSamples = 0;
  for (const group of program.keygroups)
    for (const zone of group.zones) {
      const waveId = findWaveId(zone.sampleName, sampleNameToWaveId);
      if (!waveId) ++missingSamples;
      zones.push({ ...zone, waveId });
    }
  return {
    engineTypeId: AKAI_S3K_ENGINE_TYPE,
    schemaVersion: AKAI_S3K_SCHEMA_VERSION,
    calibration: { measured: false, tolerance: AKAI_S3K_TOLERANCE },
    geometry: {
      keygroups: Math.min(program.keygroups.length, AKAI_S3K_MAX_KEYGROUPS),
      zonesPerKeygroup: AKAI_S3K_ZONES, voices: 32, loops: AKAI_S3K_LOOP_COUNT, timeStretch: false,
    },
    stateJson: buildStateJson(program),
    zones,
    missingSamples,
    provenance: { sourceFormat, measuredHardware: false, tolerance: AKAI_S3K_TOLERANCE, copiedCoefficients: false },
  };
}

/**
 * Extrae parámetros físicos canónicos desde un AkaiS3KProgramSource para el manifest universal.
 */
export function extractAkaiS3KPhysicalPatch(program: AkaiS3KProgramSource): Partial<McxPartialConfig> {
  const p = program.params;
  const cutoffWire = clamp(p.filter1Cutoff ?? 70, 0, 99);
  // Ley S3K: 8 * 2^(cutoff / 9.5) Hz
  const cutoffHz = Math.round(Math.min(20000, Math.max(20, 8.0 * Math.pow(2.0, cutoffWire / 9.5))));
  const resoWire = clamp(p.filter1Resonance ?? 0, 0, 99);
  const resonance = Number((0.7 + (resoWire / 99.0) * 19.3).toFixed(2));

  // Tiempos de envolvente de Akai S3K:
  // attack: 2ms * 2^(wire / 12)
  // decay/release: 10ms * 2^(wire / 14)
  const aWire = clamp(p.env1Attack ?? 5, 0, 99);
  const dWire = clamp(p.env1Decay ?? 35, 0, 99);
  const sWire = clamp(p.env1Sustain ?? 80, 0, 99);
  const rWire = clamp(p.env1Release ?? 30, 0, 99);

  const aMs = Math.round(2.0 * Math.pow(2.0, aWire / 12.0));
  const dMs = Math.round(10.0 * Math.pow(2.0, dWire / 14.0));
  const sLev = Number((sWire / 99.0).toFixed(2));
  const rMs = Math.round(10.0 * Math.pow(2.0, rWire / 14.0));

  return {
    cutoffHz,
    resonance,
    filterModel: 'roland_tc6116_tvf',
    filterType: 'lpf24',
    ampEnv4T4L: {
      t1Ms: Math.max(1, aMs),
      t2Ms: Math.max(1, dMs),
      t3Ms: Math.max(1, dMs * 2),
      t4Ms: Math.max(1, rMs),
      l1: 1.0,
      l2: sLev,
      l3: sLev,
    },
  };
}
