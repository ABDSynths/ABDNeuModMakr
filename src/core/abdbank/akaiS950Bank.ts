// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S900/S950 -> .abdbank data-only block
// ─────────────────────────────────────────────────────────
// Limpieza: la geometría y los 38 códigos vienen de nuestro contrato
// (`ABDShared/Code/SynthCore/S950PatchFields.h`), no de la ROM ni del ZIP.
// No se copia ninguna curva, tabla ni preset. Las curvas físicas siguen en
// `ABDShared/AkaiS950Curves` con measured=false y tolerancia declarada.

import type { McxPartialConfig } from './types.ts';

export const AKAI_S950_ENGINE_TYPE = 'akai_s950_synth';
export const AKAI_S950_SCHEMA_VERSION = 1;
export const AKAI_S950_TOLERANCE = 0.25;
export const AKAI_S950_BLOCK_SIZE = 1024;
export const AKAI_S950_DIR_ENTRIES = 64;
export const AKAI_S950_DIR_ENTRY_SIZE = 24;
export const AKAI_S950_FAT_OFFSET = 0x600;
export const AKAI_S950_FAT_END = 0x8000;
export const AKAI_S950_PROGRAM_HEADER = 38;
export const AKAI_S950_KEYGROUP_SIZE = 70;
export const AKAI_S950_ZONE_STRIDE = 22;
export const AKAI_S950_NAME_SIZE = 10;
export const AKAI_S950_MAX_KEYGROUPS = 64;

type Encoding = 'u' | 's' | 'p' | 'bit';

interface FieldDef {
  code: string;
  offset: number;
  encoding: Encoding;
  lo: number;
  hi: number;
  mask?: number;
  vcf?: boolean;
}

export interface AkaiS950KeygroupSource {
  index: number;
  lowKey: number;
  highKey: number;
  velocitySwitch: number;
  flags: number;
  softSampleName: string;
  loudSampleName: string;
  softFine: number;
  loudFine: number;
  softTranspose: number;
  loudTranspose: number;
  softFilter: number;
  loudFilter: number;
  softLoudness: number;
  loudLoudness: number;
  params: Record<string, number>;
}

export interface AkaiS950ProgramSource {
  name: string;
  keygroups: AkaiS950KeygroupSource[];
}

export interface AkaiS950ZoneMeta {
  index: number;
  lowKey: number;
  highKey: number;
  velocitySwitch: number;
  flags: number;
  softWaveId: string;
  loudWaveId: string;
  softFineCents: number;
  loudFineCents: number;
  softTranspose: number;
  loudTranspose: number;
  softFilter: number;
  loudFilter: number;
  softLoudness: number;
  loudLoudness: number;
  params: Record<string, number>;
}

// Los 38 campos del contrato, en el mismo orden. `vcf` marca los cuatro bytes
// que un S900 puede dejar en blanco (0x20): blanco es envolvente plana, no 32.
const FIELDS: readonly FieldDef[] = [
  { code: 'lowKey', offset: 0, encoding: 'u', lo: 0, hi: 127 },
  { code: 'highKey', offset: 1, encoding: 'u', lo: 0, hi: 127 },
  { code: 'velocitySwitch', offset: 2, encoding: 'u', lo: 1, hi: 128 },
  { code: 'vcaAttack', offset: 3, encoding: 'u', lo: 0, hi: 99 },
  { code: 'vcaDecay', offset: 4, encoding: 'u', lo: 0, hi: 99 },
  { code: 'vcaSustain', offset: 5, encoding: 'u', lo: 0, hi: 99 },
  { code: 'vcaRelease', offset: 6, encoding: 'u', lo: 0, hi: 99 },
  { code: 'velToFilter', offset: 7, encoding: 'u', lo: 0, hi: 99 },
  { code: 'keyToFilter', offset: 8, encoding: 'u', lo: 0, hi: 99 },
  { code: 'velToAttack', offset: 9, encoding: 'u', lo: 0, hi: 99 },
  { code: 'velToRelease', offset: 10, encoding: 's', lo: -50, hi: 50 },
  { code: 'velToLoudness', offset: 11, encoding: 'u', lo: 0, hi: 99 },
  { code: 'warpVelocity', offset: 12, encoding: 'u', lo: 0, hi: 99 },
  { code: 'warpDepth', offset: 13, encoding: 's', lo: -50, hi: 50 },
  { code: 'warpTime', offset: 14, encoding: 'u', lo: 0, hi: 99 },
  { code: 'lfoDelay', offset: 15, encoding: 'u', lo: 0, hi: 99 },
  { code: 'lfoRate', offset: 16, encoding: 'u', lo: 0, hi: 99 },
  { code: 'lfoDepth', offset: 17, encoding: 'u', lo: 0, hi: 99 },
  { code: 'lfoAftertouch', offset: 21, encoding: 'u', lo: 0, hi: 50 },
  { code: 'lfoModwheel', offset: 22, encoding: 'u', lo: 0, hi: 50 },
  { code: 'outputPort', offset: 19, encoding: 'p', lo: 0, hi: 10 },
  { code: 'vcfAmount', offset: 23, encoding: 's', lo: -50, hi: 50 },
  { code: 'vcfAttack', offset: 34, encoding: 'u', lo: 0, hi: 99, vcf: true },
  { code: 'vcfDecay', offset: 35, encoding: 'u', lo: 0, hi: 99, vcf: true },
  { code: 'vcfSustain', offset: 36, encoding: 'u', lo: 0, hi: 99, vcf: true },
  { code: 'vcfRelease', offset: 37, encoding: 'u', lo: 0, hi: 99, vcf: true },
  { code: 'softFine', offset: 42, encoding: 'u', lo: 0, hi: 255 },
  { code: 'softTranspose', offset: 43, encoding: 's', lo: -50, hi: 50 },
  { code: 'softFilter', offset: 44, encoding: 'u', lo: 0, hi: 99 },
  { code: 'softLoudness', offset: 45, encoding: 's', lo: -50, hi: 50 },
  { code: 'loudFine', offset: 64, encoding: 'u', lo: 0, hi: 255 },
  { code: 'loudTranspose', offset: 65, encoding: 's', lo: -50, hi: 50 },
  { code: 'loudFilter', offset: 66, encoding: 'u', lo: 0, hi: 99 },
  { code: 'loudLoudness', offset: 67, encoding: 's', lo: -50, hi: 50 },
  { code: 'constantPitch', offset: 18, encoding: 'bit', lo: 0, hi: 1, mask: 0x01 },
  { code: 'lfoDesync', offset: 18, encoding: 'bit', lo: 0, hi: 1, mask: 0x04 },
  { code: 'oneShot', offset: 18, encoding: 'bit', lo: 0, hi: 1, mask: 0x08 },
  { code: 'velocityReleaseOn', offset: 18, encoding: 'bit', lo: 0, hi: 1, mask: 0x10 },
];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const readU16 = (b: Uint8Array, at: number): number => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);

function readName(bytes: Uint8Array, at: number, size: number): string {
  let out = '';
  for (let i = 0; i < size; ++i) {
    const c = bytes[at + i] ?? 0x20;
    out += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : ' ';
  }
  return out.trim() || 'UNTITLED';
}

function readSampleName(record: Uint8Array, at: number): string {
  let out = '';
  for (let i = 0; i < AKAI_S950_NAME_SIZE; ++i) {
    const c = record[at + i] ?? 0;
    if (c === 0 || c === 0x20) {
      if (out.length > 0) break;
      continue;
    }
    out += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : ' ';
  }
  return out.trim().toUpperCase();
}

interface DirEntry { name: string; type: string; length: number; startBlock: number }

function readDirectory(bytes: Uint8Array): DirEntry[] {
  const entries: DirEntry[] = [];
  for (let i = 0; i < AKAI_S950_DIR_ENTRIES; ++i) {
    const at = i * AKAI_S950_DIR_ENTRY_SIZE;
    if (at + AKAI_S950_DIR_ENTRY_SIZE > bytes.length) break;
    if (bytes[at] === 0) continue;
    const type = String.fromCharCode(bytes[at + 16] ?? 0);
    if (!'PSDO'.includes(type)) continue;
    const length = ((bytes[at + 17] ?? 0) | ((bytes[at + 18] ?? 0) << 8) | ((bytes[at + 19] ?? 0) << 16)) >>> 0;
    entries.push({ name: readName(bytes, at, 10), type, length, startBlock: readU16(bytes, at + 20) });
  }
  return entries;
}

function readFileBytes(bytes: Uint8Array, entry: DirEntry): Uint8Array | undefined {
  const totalBlocks = Math.floor(bytes.length / AKAI_S950_BLOCK_SIZE);
  const out: number[] = [];
  const seen = new Set<number>();
  let block = entry.startBlock;
  while (block !== AKAI_S950_FAT_END && block >= 0 && block < totalBlocks &&
         !seen.has(block) && out.length < entry.length) {
    seen.add(block);
    const at = block * AKAI_S950_BLOCK_SIZE;
    const take = Math.min(AKAI_S950_BLOCK_SIZE, entry.length - out.length);
    for (let i = 0; i < take; ++i) out.push(bytes[at + i] ?? 0);
    block = readU16(bytes, AKAI_S950_FAT_OFFSET + block * 2);
  }
  return out.length === entry.length ? Uint8Array.from(out) : undefined;
}

function readField(record: Uint8Array, def: FieldDef, vcfBlank: boolean): number {
  const raw = record[def.offset] ?? 0;
  let value: number;
  if (def.encoding === 's') value = (raw << 24) >> 24;
  else if (def.encoding === 'p') value = raw === 0xff ? 0 : raw + 1;
  else if (def.encoding === 'bit') value = (raw & (def.mask ?? 0)) !== 0 ? 1 : 0;
  else value = raw;
  if (def.vcf && vcfBlank) value = def.offset === 36 ? 99 : 0;
  return clamp(value, def.lo, def.hi);
}

export function isAkaiS950DiskImage(bytes: Uint8Array): boolean {
  const blocks = Math.floor(bytes.length / AKAI_S950_BLOCK_SIZE);
  if (bytes.length % AKAI_S950_BLOCK_SIZE !== 0 || (blocks !== 800 && blocks !== 1600)) return false;
  return readDirectory(bytes).some((e) => e.type === 'P' && e.length >= AKAI_S950_PROGRAM_HEADER + AKAI_S950_KEYGROUP_SIZE);
}

export function parseAkaiS950Program(bytes: Uint8Array, programName?: string): AkaiS950ProgramSource {
  const dir = readDirectory(bytes).filter((e) => e.type === 'P');
  const wanted = programName?.trim().toUpperCase();
  const entry = (wanted ? dir.find((e) => e.name.toUpperCase() === wanted) : dir[0]);
  if (!entry) throw new Error(`Akai S950 program "${programName ?? '0'}" not found`);

  const file = readFileBytes(bytes, entry);
  const body = entry.length - AKAI_S950_PROGRAM_HEADER;
  if (!file || body < AKAI_S950_KEYGROUP_SIZE || body % AKAI_S950_KEYGROUP_SIZE !== 0)
    throw new Error(`Akai S950 program "${entry.name}" has no whole keygroups`);

  const count = Math.min(body / AKAI_S950_KEYGROUP_SIZE, AKAI_S950_MAX_KEYGROUPS);
  const keygroups: AkaiS950KeygroupSource[] = [];
  for (let kg = 0; kg < count; ++kg) {
    const at = AKAI_S950_PROGRAM_HEADER + kg * AKAI_S950_KEYGROUP_SIZE;
    const record = file.subarray(at, at + AKAI_S950_KEYGROUP_SIZE);
    const vcfBlank = [34, 35, 36, 37].every((o) => (record[o] ?? 0) === 0x20);
    const params: Record<string, number> = {};
    for (const def of FIELDS) params[def.code] = readField(record, def, vcfBlank);

    const flags = (params.constantPitch ? 0x01 : 0) | (params.lfoDesync ? 0x04 : 0) |
      (params.oneShot ? 0x08 : 0) | (params.velocityReleaseOn ? 0x10 : 0);
    keygroups.push({
      index: kg,
      lowKey: params.lowKey,
      highKey: Math.max(params.lowKey, params.highKey),
      velocitySwitch: params.velocitySwitch,
      flags,
      softSampleName: readSampleName(record, 24),
      loudSampleName: readSampleName(record, 24 + AKAI_S950_ZONE_STRIDE),
      softFine: params.softFine,
      loudFine: params.loudFine,
      softTranspose: params.softTranspose,
      loudTranspose: params.loudTranspose,
      softFilter: params.softFilter,
      loudFilter: params.loudFilter,
      softLoudness: params.softLoudness,
      loudLoudness: params.loudLoudness,
      params,
    });
  }
  return { name: entry.name, keygroups };
}

function findWaveId(name: string, map: Map<string, string>): string {
  if (!name) return '';
  const candidates = [name, `${name}.wav`, name.toUpperCase(), `${name.toUpperCase()}.wav`, name.toLowerCase()];
  for (const key of candidates) {
    const found = map.get(key);
    if (found) return found;
  }
  return '';
}

export function buildAkaiS950Block(
  program: AkaiS950ProgramSource,
  sampleNameToWaveId: Map<string, string>
): Record<string, unknown> {
  const zones: AkaiS950ZoneMeta[] = program.keygroups.map((kg) => ({
    index: kg.index,
    lowKey: kg.lowKey,
    highKey: kg.highKey,
    velocitySwitch: kg.velocitySwitch,
    flags: kg.flags,
    softWaveId: findWaveId(kg.softSampleName, sampleNameToWaveId),
    loudWaveId: findWaveId(kg.loudSampleName, sampleNameToWaveId),
    softFineCents: (kg.softFine * 100) / 16,
    loudFineCents: (kg.loudFine * 100) / 16,
    softTranspose: kg.softTranspose,
    loudTranspose: kg.loudTranspose,
    softFilter: kg.softFilter,
    loudFilter: kg.loudFilter,
    softLoudness: kg.softLoudness,
    loudLoudness: kg.loudLoudness,
    params: kg.params,
  }));
  return {
    engineTypeId: AKAI_S950_ENGINE_TYPE,
    schemaVersion: AKAI_S950_SCHEMA_VERSION,
    calibration: { measured: false, tolerance: AKAI_S950_TOLERANCE },
    keygroups: zones,
  };
}

/**
 * Extrae parámetros físicos canónicos desde un AkaiS950ProgramSource para el manifest universal.
 */
export function extractAkaiS950PhysicalPatch(program: AkaiS950ProgramSource): Partial<McxPartialConfig> {
  const kg = program.keygroups[0];
  const p = kg?.params ?? {};
  const filterPanel = clamp(kg?.loudFilter ?? kg?.softFilter ?? 99, 0, 99);
  // Ley S950: 40 * (16000/40)^(panel/99)
  const cutoffHz = Math.round(40.0 * Math.pow(400.0, filterPanel / 99.0));

  const aPanel = clamp(p.vcaAttack ?? 5, 0, 99);
  const dPanel = clamp(p.vcaDecay ?? 40, 0, 99);
  const sPanel = clamp(p.vcaSustain ?? 80, 0, 99);
  const rPanel = clamp(p.vcaRelease ?? 30, 0, 99);

  // VCA attack: 3.6ms a 2700ms exp
  const aMs = Math.round(3.6 * Math.pow(750.0, aPanel / 99.0));
  // Decay/Release: 3.6ms a 11000ms exp
  const dMs = Math.round(3.6 * Math.pow(3055.0, dPanel / 99.0));
  const sLev = Number((sPanel / 99.0).toFixed(2));
  const rMs = Math.round(3.6 * Math.pow(3055.0, rPanel / 99.0));

  return {
    cutoffHz,
    resonance: 0.2,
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
