// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai Z4/Z8/MPC4000 -> .abdbank data-only block
// ─────────────────────────────────────────────────────────
// Clean-room: no se lee la ROM ni se copian bytes, curvas ni presets. La fuente
// es un descriptor JN nuestro (`foo.z48.json`) que acompaña a los WAV. Las
// leyes fisicas siguen declaradas `sin medir` en el CDD `akai_z48`.
//
// Las claves indexadas de abajo son la traduccion del CDD plano a las claves
// del motor (`kg0.tune`, `kg0.z0.loop1Start`, `mod0.amount`). No son offsets de
// disco: el bloque es data-only y el host lo carga sin crear tipos de rack.

export const AKAI_Z48_ENGINE_TYPE = 'akai_z48_synth';
export const AKAI_Z48_SCHEMA_VERSION = 1;
export const AKAI_Z48_TOLERANCE = 'sin medir';
export const AKAI_Z48_KEYGROUPS = 128;
export const AKAI_Z48_ZONES = 4;
export const AKAI_Z48_LOOPS = 8;
export const AKAI_Z48_VOICES = 64;

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' ? clamp(v, -1e9, 1e9) : fallback;
const wireCents = (v: number): number => clamp(v / 99, 0, 1) * 100 - 50;
const wireDb = (v: number): number => clamp(v / 99, 0, 1) * 96 - 96;
const wirePan = (v: number): number => clamp(v / 99, 0, 1) * 2 - 1;

interface RawObject { [key: string]: unknown }

export interface AkaiZ48ZoneSource {
  index: number;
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
  sampleBits: number;
  sampleChannels: number;
  sampleRate: number;
  sampleLevel: number;
  filterEnvDepth: number;
  lfoToPitch: number;
  lfoToFilter: number;
  crossfadeIn: number;
  crossfadeOut: number;
  loops: Array<{ start: number; end: number }>;
  params: Record<string, number>;
}

export interface AkaiZ48ProgramSource {
  name: string;
  params: Record<string, number>;
  keygroups: Array<{
    index: number;
    lowKey: number;
    highKey: number;
    zones: AkaiZ48ZoneSource[];
    params: Record<string, number>;
  }>;
  modSlots: Array<{ source: number; dest: number; amount: number }>;
}

export interface AkaiZ48ZoneMeta extends AkaiZ48ZoneSource { waveId: string }

export interface AkaiZ48BankBlock {
  engineTypeId: typeof AKAI_Z48_ENGINE_TYPE;
  schemaVersion: 1;
  calibration: { measured: false; tolerance: typeof AKAI_Z48_TOLERANCE };
  geometry: {
    keygroups: number;
    zonesPerKeygroup: number;
    voices: number;
    loops: number;
    timeStretch: true;
  };
  stateJson: string;
  zones: AkaiZ48ZoneMeta[];
  missingSamples: number;
  provenance: {
    sourceFormat: 'akai_z48_program_json';
    measuredHardware: false;
    tolerance: typeof AKAI_Z48_TOLERANCE;
    copiedCoefficients: false;
    stretchDeclared: true;
  };
}

/** Defaults del CDD, derivados en grupo para no hardcodear 132 lineas. */
function defaultGlobals(): Record<string, number> {
  const out: Record<string, number> = {
    programNumber: 0, polyphony: 63, programLoudness: 80, programTune: 50,
    outputPort: 0, fx1Send: 0, fx2Send: 0, keygroupCount: 1, crossfadeEnable: 0,
    keygroupXfadeTime: 0, muteGroup: 0, filterMode: 0,
    filter1Enable: 1, filter2Enable: 0, filter3Enable: 0,
    pitchBendRange: 2, modWheelDepth: 0, aftertouchDepth: 0,
    stretchMode: 0, stretchAmount: 50, stretchQuality: 2,
    originalTempo: 120, targetTempo: 120, stretchAttack: 0,
    stretchFilterClose: 0, resampleRate: 44100, sampleFormat: 1,
    masterLevel: 80, masterPan: 50,
  };
  for (let i = 1; i <= 3; ++i) {
    out[`env${i}Attack`] = 0;
    out[`env${i}Decay`] = 80;
    out[`env${i}Sustain`] = 80;
    out[`env${i}Release`] = 80;
  }
  for (let i = 1; i <= 2; ++i) {
    out[`lfo${i}Shape`] = 0;
    out[`lfo${i}Rate`] = 40;
    out[`lfo${i}Depth`] = 0;
    out[`lfo${i}Delay`] = 0;
  }
  for (let i = 1; i <= 3; ++i) {
    out[`filter${i}Cutoff`] = 80;
    out[`filter${i}Resonance`] = 0;
    out[`filter${i}KeyTrack`] = 100;
  }
  for (let i = 1; i <= AKAI_Z48_LOOPS; ++i) {
    out[`loop${i}Start`] = 0;
    out[`loop${i}End`] = 0;
  }
  for (let i = 1; i <= 8; ++i) {
    out[`modSlot${i}Source`] = 0;
    out[`modSlot${i}Dest`] = 0;
    out[`modSlot${i}Amount`] = 0;
  }
  Object.assign(out, {
    kgLowKey: 0, kgHighKey: 127, kgTune: 50, kgLevel: 80, kgPan: 50,
    kgOutput: 0, kgMuteGroup: 0, kgCrossfade: 0, kgEnvSelect: 0, kgFilterSelect: 0,
    zoneLowKey: 0, zoneHighKey: 127, zoneVelLow: 0, zoneVelHigh: 127,
    sampleId: 0, sampleStart: 0, sampleEnd: 0, playbackMode: 1, oneShot: 0,
    zoneFineTune: 50, zoneCoarseTune: 0, zoneLevel: 80, zonePan: 50,
    filterEnvDepth: 0, lfoToPitch: 0, lfoToFilter: 0,
    crossfadeIn: 0, crossfadeOut: 0,
    sampleRootNote: 60, sampleFineTune: 50, sampleBits: 24,
    sampleChannels: 2, sampleRate: 44100, sampleLevel: 80,
  });
  return out;
}

const KG_FIELDS: Array<[string, string]> = [
  ['kgLowKey', 'lowKey'], ['kgHighKey', 'highKey'], ['kgTune', 'tune'],
  ['kgLevel', 'level'], ['kgPan', 'pan'], ['kgOutput', 'output'],
  ['kgMuteGroup', 'muteGroup'], ['kgCrossfade', 'xfade'],
  ['kgEnvSelect', 'envSelect'], ['kgFilterSelect', 'filterSelect'],
];

const ZONE_FIELDS: Array<[string, string]> = [
  ['zoneLowKey', 'lowKey'], ['zoneHighKey', 'highKey'],
  ['zoneVelLow', 'velLow'], ['zoneVelHigh', 'velHigh'],
  ['sampleId', 'sampleId'], ['sampleStart', 'start'], ['sampleEnd', 'end'],
  ['playbackMode', 'playbackMode'], ['oneShot', 'oneShot'],
  ['zoneFineTune', 'zoneFineTune'], ['zoneCoarseTune', 'coarse'],
  ['zoneLevel', 'level'], ['zonePan', 'pan'],
  ['filterEnvDepth', 'filterEnvDepth'], ['lfoToPitch', 'lfoToPitch'],
  ['lfoToFilter', 'lfoToFilter'], ['crossfadeIn', 'crossfadeIn'],
  ['crossfadeOut', 'crossfadeOut'], ['sampleRootNote', 'sampleRootNote'],
  ['sampleFineTune', 'sampleFineTune'], ['sampleBits', 'sampleBits'],
  ['sampleChannels', 'sampleChannels'], ['sampleRate', 'sampleRate'],
  ['sampleLevel', 'sampleLevel'],
];

function normalizeZone(raw: RawObject, index: number): AkaiZ48ZoneSource {
  const params: Record<string, number> = {};
  const defaults = defaultGlobals();
  for (const [id] of ZONE_FIELDS) params[id] = num(raw[id], defaults[id]);
  const loops: Array<{ start: number; end: number }> = [];
  for (let i = 1; i <= AKAI_Z48_LOOPS; ++i) {
    loops.push({
      start: Math.round(num(raw[`loop${i}Start`], 0)),
      end: Math.round(num(raw[`loop${i}End`], 0)),
    });
  }
  const fine = wireCents(params.zoneFineTune);
  const levelDb = wireDb(params.zoneLevel);
  const pan = wirePan(params.zonePan);
  return {
    index,
    lowKey: Math.round(clamp(params.zoneLowKey, 0, 127)),
    highKey: Math.round(clamp(params.zoneHighKey, params.zoneLowKey, 127)),
    velLow: Math.round(clamp(params.zoneVelLow, 0, 127)),
    velHigh: Math.round(clamp(params.zoneVelHigh, params.zoneVelLow, 127)),
    sampleName: typeof raw.sampleName === 'string' ? raw.sampleName : '',
    sampleId: Math.round(clamp(params.sampleId, 0, 9999)),
    rootKey: Math.round(clamp(params.sampleRootNote, 0, 127)),
    fineCents: fine,
    coarse: clamp(params.zoneCoarseTune, -24, 24),
    levelDb,
    pan,
    oneShot: params.oneShot !== 0,
    playbackMode: Math.round(clamp(params.playbackMode, 0, 5)),
    sampleBits: Math.round(clamp(params.sampleBits, 8, 24)),
    sampleChannels: Math.round(clamp(params.sampleChannels, 1, 2)),
    sampleRate: Math.round(clamp(params.sampleRate, 8000, 96000)),
    sampleLevel: Math.round(clamp(params.sampleLevel, 0, 99)),
    filterEnvDepth: params.filterEnvDepth,
    lfoToPitch: params.lfoToPitch,
    lfoToFilter: params.lfoToFilter,
    crossfadeIn: clamp(params.crossfadeIn / 99, 0, 1),
    crossfadeOut: clamp(params.crossfadeOut / 99, 0, 1),
    loops,
    params,
  };
}

/** Parsea nuestro descriptor `.z48.json`; nunca interpreta bytes de ROM. */
export function parseAkaiZ48ProgramJson(bytes: Uint8Array): AkaiZ48ProgramSource {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('Akai Z48 program JSON is not valid JSON');
  }
  if (parsed === null || typeof parsed !== 'object')
    throw new Error('Akai Z48 program JSON must be an object');
  const raw = parsed as RawObject;
  if (raw.block !== 'akaiZ48' && raw.engineTypeId !== AKAI_Z48_ENGINE_TYPE)
    throw new Error('Akai Z48 program JSON missing block marker');
  const defaults = defaultGlobals();
  const params: Record<string, number> = { ...defaults };
  if (raw.params && typeof raw.params === 'object')
    for (const [k, v] of Object.entries(raw.params as RawObject))
      if (k in defaults) params[k] = num(v, defaults[k]);

  const groups: AkaiZ48ProgramSource['keygroups'] = [];
  const rawGroups = Array.isArray(raw.keygroups) ? raw.keygroups : [];
  for (let g = 0; g < Math.min(rawGroups.length, AKAI_Z48_KEYGROUPS); ++g) {
    const rg = (rawGroups[g] ?? {}) as RawObject;
    const gp: Record<string, number> = {};
    for (const [id] of KG_FIELDS) gp[id] = num(rg[id], defaults[id]);
    const zones: AkaiZ48ZoneSource[] = [];
    const rawZones = Array.isArray(rg.zones) ? rg.zones : [];
    for (let z = 0; z < Math.min(rawZones.length, AKAI_Z48_ZONES); ++z)
      zones.push(normalizeZone((rawZones[z] ?? {}) as RawObject, z));
    groups.push({
      index: g,
      lowKey: Math.round(clamp(gp.kgLowKey, 0, 127)),
      highKey: Math.round(clamp(gp.kgHighKey, gp.kgLowKey, 127)),
      zones,
      params: gp,
    });
  }
  const modSlots: AkaiZ48ProgramSource['modSlots'] = [];
  const rawMods = Array.isArray(raw.modSlots) ? raw.modSlots : [];
  for (let i = 0; i < Math.min(rawMods.length, 8); ++i) {
    const rm = (rawMods[i] ?? {}) as RawObject;
    modSlots.push({
      source: Math.round(clamp(num(rm.source, 0), 0, 31)),
      dest: Math.round(clamp(num(rm.dest, 0), 0, 47)),
      amount: clamp(num(rm.amount, 0), -99, 99),
    });
  }
  return {
    name: typeof raw.name === 'string' ? raw.name : 'Z48 PROGRAM',
    params,
    keygroups: groups,
    modSlots,
  };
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

const n4 = (value: number): number => Number(clamp(value, -1e9, 1e9).toFixed(4));

/**
 * Serializa el CDD plano (144 ids) y las claves indexadas que el motor aplica.
 * Las leyes fisicas no se convierten aqui: los valores viajan en dominio de panel
 * y el motor las interpreta con sus propias curvas `sin medir`.
 */
function buildStateJson(program: AkaiZ48ProgramSource): string {
  const parts: string[] = [
    '"version":1',
    `"engine":${JSON.stringify(AKAI_Z48_ENGINE_TYPE)}`,
    `"preset":${JSON.stringify(`z48_${program.name.toLowerCase()}`)}`,
  ];
  for (const [key, value] of Object.entries(program.params))
    parts.push(`${JSON.stringify(key)}:${n4(value)}`);

  for (const group of program.keygroups) {
    const prefix = `kg${group.index}`;
    const gp = group.params;
    const groupFields: Array<[string, number]> = [
      ['lowKey', gp.kgLowKey], ['highKey', gp.kgHighKey],
      ['tune', gp.kgTune], ['level', gp.kgLevel], ['pan', gp.kgPan],
      ['output', gp.kgOutput], ['muteGroup', gp.kgMuteGroup],
      ['xfade', gp.kgCrossfade], ['envSelect', gp.kgEnvSelect],
      ['filterSelect', gp.kgFilterSelect],
    ];
    for (const [field, value] of groupFields)
      parts.push(`${JSON.stringify(`${prefix}.${field}`)}:${n4(value)}`);

    for (const zone of group.zones) {
      const z = `${prefix}.z${zone.index}`;
      const zp = zone.params;
      const zoneFields: Array<[string, number]> = [
        ['lowKey', zone.lowKey], ['highKey', zone.highKey],
        ['velLow', zone.velLow], ['velHigh', zone.velHigh],
        ['sampleId', zone.sampleId], ['rootKey', zone.rootKey],
        ['start', zp.sampleStart], ['end', zp.sampleEnd],
        ['loopIndex', 0], ['playbackMode', zone.playbackMode],
        ['oneShot', zone.oneShot ? 1 : 0], ['coarse', zone.coarse],
        ['pan', zone.pan], ['levelDb', zone.levelDb],
        ['crossfadeIn', zone.crossfadeIn], ['crossfadeOut', zone.crossfadeOut],
        ['filterEnvDepth', zp.filterEnvDepth], ['lfoToPitch', zp.lfoToPitch],
        ['lfoToFilter', zp.lfoToFilter], ['zoneFineTune', zp.zoneFineTune],
        ['sampleRootNote', zp.sampleRootNote], ['sampleBits', zp.sampleBits],
        ['sampleChannels', zp.sampleChannels], ['sampleRate', zp.sampleRate],
        ['sampleLevel', zp.sampleLevel],
      ];
      for (let i = 1; i <= AKAI_Z48_LOOPS; ++i) {
        zoneFields.push([`loop${i}Start`, zone.loops[i - 1].start]);
        zoneFields.push([`loop${i}End`, zone.loops[i - 1].end]);
      }
      for (const [field, value] of zoneFields)
        parts.push(`${JSON.stringify(`${z}.${field}`)}:${n4(value)}`);
    }
  }

  for (let i = 0; i < 8; ++i) {
    const slot = program.modSlots[i];
    if (!slot) continue;
    parts.push(`${JSON.stringify(`mod${i}.source`)}:${slot.source}`);
    parts.push(`${JSON.stringify(`mod${i}.dest`)}:${slot.dest}`);
    parts.push(`${JSON.stringify(`mod${i}.amount`)}:${n4(slot.amount / 99)}`);
  }
  return `{${parts.join(',')}}`;
}

export function buildAkaiZ48Block(
  program: AkaiZ48ProgramSource,
  sampleNameToWaveId: Map<string, string>,
  sourceFormat: 'akai_z48_program_json' = 'akai_z48_program_json'
): AkaiZ48BankBlock {
  const zones: AkaiZ48ZoneMeta[] = [];
  let missingSamples = 0;
  for (const group of program.keygroups)
    for (const zone of group.zones) {
      const waveId = findWaveId(zone.sampleName, sampleNameToWaveId);
      if (!waveId) ++missingSamples;
      zones.push({ ...zone, waveId });
    }
  return {
    engineTypeId: AKAI_Z48_ENGINE_TYPE,
    schemaVersion: AKAI_Z48_SCHEMA_VERSION,
    calibration: { measured: false, tolerance: AKAI_Z48_TOLERANCE },
    geometry: {
      keygroups: Math.min(program.keygroups.length, AKAI_Z48_KEYGROUPS),
      zonesPerKeygroup: AKAI_Z48_ZONES,
      voices: AKAI_Z48_VOICES,
      loops: AKAI_Z48_LOOPS,
      timeStretch: true,
    },
    stateJson: buildStateJson(program),
    zones,
    missingSamples,
    provenance: {
      sourceFormat,
      measuredHardware: false,
      tolerance: AKAI_Z48_TOLERANCE,
      copiedCoefficients: false,
      stretchDeclared: true,
    },
  };
}
