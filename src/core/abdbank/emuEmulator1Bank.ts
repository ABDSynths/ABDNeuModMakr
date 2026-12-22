// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu Emulator I (1981) data-only .abdbank block
//
// Translates ParsedSamplerPreset (from EmuEmulator1Format.ts) into the clean-room
// `emulator1` v2 manifest block. Contains zero ROM bytes, tables, or presets:
// all default synthesis curves are derived and declared measuredHardware=false.
// ─────────────────────────────────────────────────────────

import type { ParsedImportRegion, ParsedSamplerPreset } from '../import/rawSamplerParsers.ts';

export const EMULATOR1_ENGINE_TYPE = 'emulator1_synth';
export const EMULATOR1_ZONE_LIMIT = 32;
export const EMULATOR1_TOLERANCE = 'sin medir';

export interface EmuEmulator1PitchWord { timer: number; vcf: number; }

export interface EmuEmulator1Zone {
  index: number; half: number; waveId: string;
  lowKey: number; highKey: number; lowVel: number; highVel: number;
  rootKey: number; coarseTune: number; fineTuneCents: number;
  volumeDb: number; pan50: number;
  loop: boolean; loopRelease: boolean; loopStart: number; loopEnd: number;
  flags1: number; introFrames: number; loopLength: number;
  tailFrames: number; endFrame: number; baseNote: number; baseMidi: number; pitchTable: EmuEmulator1PitchWord[];
}

export interface EmuEmulator1BankHalf {
  soundType: number; naturalRelease: boolean; keysPerZone: number; maxZones: number;
}

export interface EmuEmulator1BankBlock {
  engineTypeId: 'emulator1_synth';
  schemaVersion: 2;
  measuredHardware: false;
  tolerance: 'sin medir';
  sourceFormat: string;
  presetName: string;
  stateJson: string;
  banks: { lower: EmuEmulator1BankHalf; upper: EmuEmulator1BankHalf };
  zones: EmuEmulator1Zone[];
  provenance: {
    sourceFormat: string; sourcePreset: string;
    measuredHardware: false; tolerance: 'sin medir';
  };
}

/** Derived performance defaults matching emu_emulator1_parameter_spec.json; unmeasured. */
const DERIVED_STATE: Record<string, number> = {
  mixLevelDb: 0, outputRouting: 0, dynamicAllocation: 0,
  tuneLowerCents: 0, tuneUpperCents: 0, pitchBendSemitones: 0,
  vibratoRateHz: 5, vibratoDepth: 0, vibratoLowerEnable: 0, vibratoUpperEnable: 0,
  naturalReleaseLower: 0, naturalReleaseUpper: 0, releasePedalAssign: 2,
  releasePedalDown: 0, doublingMode: 0, channelMask: 255,
  filterOffsetLower: 0, filterOffsetUpper: 0,
  startPointLower: 0, loopLengthLower: 1, truncateLower: 1,
  startPointUpper: 0, loopLengthUpper: 1, truncateUpper: 1,
  soundModeLower: 0, soundModeUpper: 0, backwardsLower: 0, backwardsUpper: 0, swapHalves: 0,
};

const DEFAULT_TABLE: EmuEmulator1PitchWord[] = Array.from({ length: 25 }, (_, k) => ({
  timer: Math.round(0x400 - 416 * Math.pow(2, (12 - k) / 12)),
  vcf: Math.max(0, Math.min(5, Math.round(((24 - k) * 5) / 24))),
}));

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

type RegionWithZone = ParsedImportRegion & {
  emulator1Zone?: {
    half?: number; zoneIndex?: number; flags1?: number; soundType?: number; naturalRelease?: boolean;
    keyCount?: number; introFrames?: number; loopLength?: number; tailFrames?: number; endFrame?: number;
    hasLoop?: boolean; baseNote?: number; baseMidi?: number; pitchTable?: EmuEmulator1PitchWord[];
  };
};

function mapZone(region: ParsedImportRegion, index: number, sampleNameToWaveId: Map<string, string>): EmuEmulator1Zone {
  const z = (region as RegionWithZone).emulator1Zone;
  const detune = Number.isFinite(region.detuneCents) ? region.detuneCents : 0;
  const coarseTune = Math.trunc(detune / 100);
  const loopMode = region.loopMode;
  const loopStart = Math.max(0, Math.trunc(region.loopStart ?? 0));
  const loopEnd = Math.max(1, Math.trunc(region.loopEnd ?? 1));
  const table = Array.isArray(z?.pitchTable) && z.pitchTable.length === 25
    ? z.pitchTable.map((p) => ({ timer: clamp(Math.trunc(p.timer), 0, 1023), vcf: clamp(Math.trunc(p.vcf), 0, 7) }))
    : DEFAULT_TABLE;
  const half = z?.half ?? (region.lowKey >= 60 ? 1 : 0);
  const baseMidi = clamp(Math.trunc(z?.baseMidi ?? z?.baseNote ?? (half === 1 ? 60 : 36)), 0, 127);
  return {
    index, half,
    waveId: sampleNameToWaveId.get(region.sampleName) || region.sampleName,
    lowKey: clamp(region.lowKey, 0, 127), highKey: clamp(region.highKey, 0, 127),
    lowVel: clamp(region.lowVel, 1, 127), highVel: clamp(region.highVel, 1, 127),
    rootKey: clamp(region.rootKey, 0, 127), coarseTune,
    fineTuneCents: detune - coarseTune * 100,
    volumeDb: clamp(region.volumeDb, -60, 0), pan50: clamp(region.pan, -50, 50),
    loop: z?.hasLoop ?? (loopMode === 'loop_continuous' || loopMode === 'loop_sustain'),
    loopRelease: z?.naturalRelease ?? loopMode === 'loop_sustain',
    loopStart, loopEnd,
    flags1: clamp(Math.trunc(z?.flags1 ?? 0), 0, 255),
    introFrames: Math.max(0, Math.trunc(z?.introFrames ?? loopStart)),
    loopLength: Math.max(1, Math.trunc(z?.loopLength ?? (loopEnd - loopStart))),
    tailFrames: Math.max(0, Math.trunc(z?.tailFrames ?? 0)),
    endFrame: Math.max(loopEnd, Math.trunc(z?.endFrame ?? 0)),
    baseNote: baseMidi, baseMidi,
    pitchTable: table,
  };
}

function halfState(regions: ParsedImportRegion[], half: number): EmuEmulator1BankHalf {
  for (const r of regions) {
    const z = (r as RegionWithZone).emulator1Zone;
    if (z && z.half === half) {
      return {
        soundType: clamp(Math.trunc(z.soundType ?? 0), 0, 2),
        naturalRelease: Boolean(z.naturalRelease),
        keysPerZone: clamp(Math.trunc(z.keyCount ?? 25), 1, 25),
        maxZones: EMULATOR1_ZONE_LIMIT,
      };
    }
  }
  return { soundType: 0, naturalRelease: false, keysPerZone: 25, maxZones: EMULATOR1_ZONE_LIMIT };
}

export function buildEmuEmulator1Block(
  preset: ParsedSamplerPreset,
  sampleNameToWaveId: Map<string, string>,
  sourceFormat = 'e1_hfe',
): EmuEmulator1BankBlock {
  const regions = preset.regions.slice(0, EMULATOR1_ZONE_LIMIT);
  const lower = halfState(regions, 0);
  const upper = halfState(regions, 1);
  const state = {
    ...DERIVED_STATE,
    naturalReleaseLower: lower.naturalRelease ? 1 : 0,
    naturalReleaseUpper: upper.naturalRelease ? 1 : 0,
    soundModeLower: lower.soundType,
    soundModeUpper: upper.soundType,
  };
  return {
    engineTypeId: EMULATOR1_ENGINE_TYPE,
    schemaVersion: 2,
    measuredHardware: false,
    tolerance: EMULATOR1_TOLERANCE,
    sourceFormat,
    presetName: preset.presetName,
    stateJson: JSON.stringify(state),
    banks: { lower, upper },
    zones: regions.map((r, i) => mapZone(r, i, sampleNameToWaveId)),
    provenance: {
      sourceFormat, sourcePreset: preset.presetName,
      measuredHardware: false, tolerance: EMULATOR1_TOLERANCE,
    },
  };
}
