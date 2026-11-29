// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu EOS / E5P1 data-only .abdbank block
// ─────────────────────────────────────────────────────────
// Traduce el ParsedSamplerPreset ya producido por EmuDiskFormat.ts a campos
// E5P1 decodificados. No contiene bytes ROM, curvas ni tablas E-mu: los
// valores por defecto son derivados y se declaran measuredHardware=false.

import type { ParsedImportRegion, ParsedSamplerPreset } from '../import/rawSamplerParsers.ts';

export const EOS_ENGINE_TYPE = 'eos_synth';
export const EOS_ZONE_LIMIT = 64;
export const EOS_CORD_COUNT = 24;
export const EOS_TOLERANCE = 'sin medir';

// Convención propia del corte, declarada en el contrato: ids asignados en el
// orden del manual EOS 4.0 (págs. 255 y 262), NO ids de hardware. Los ids 2..4
// y 8..12 conservan la asignación anterior. Fuera de estas listas la ruta se
// emite neutra; las fuentes sin señal disponible no se inventan.
const EOS_CORD_SOURCE_TERMS = [
  ['Velocity', 2], ['Key', 3], ['InvVelocity', 4], ['CrossfadeRandom', 5],
  ['ReleaseVelocity', 6], ['Gate', 7], ['PitchWheel', 8], ['ModWheel', 9],
  ['Pressure', 10], ['Pedal', 11], ['MidiA', 12], ['MidiB', 13], ['MidiC', 14],
  ['MidiD', 15], ['MidiE', 16], ['MidiF', 17], ['MidiG', 18], ['MidiH', 19],
  ['FootSwitch1', 20], ['FootSwitch2', 21], ['MidiVolume', 22], ['MidiPan', 23],
  ['KeyGlide', 24], ['VolumeEnvelope', 25], ['FilterEnvelope', 26],
  ['AuxEnvelope', 27], ['Lfo1', 28], ['Lfo2', 29], ['WhiteNoise', 30],
  ['PinkNoise', 31], ['Random1', 32], ['Random2', 33], ['Lag0In', 34],
  ['Lag1In', 35], ['ClockDivisor', 36], ['DcOffset', 37], ['SummingAmp', 38],
  ['Switch', 39], ['AbsoluteValue', 40], ['Diode', 41], ['FlipFlop', 42],
  ['Quantizer', 43], ['Gain4x', 44],
] as const;

const EOS_CORD_DESTINATION_TERMS = [
  ['FilterFreq', 8], ['FilterRes', 9], ['Pitch', 10], ['Level', 11], ['Pan', 12],
  ['KeySustain', 13], ['FinePitch', 14], ['CoarsePitch', 15], ['Glide', 16],
  ['ChorusAmount', 17], ['ChorusPositionItd', 18], ['SampleStart', 19],
  ['SampleLoop', 20], ['SampleRetrigger', 21], ['VolEnvRates', 22],
  ['VolEnvAttack', 23], ['VolEnvDecay', 24], ['VolEnvRelease', 25],
  ['FiltEnvRates', 26], ['FiltEnvAttack', 27], ['FiltEnvDecay', 28],
  ['FiltEnvRelease', 29], ['FiltEnvTrigger', 30], ['AuxEnvRates', 31],
  ['AuxEnvAttack', 32], ['AuxEnvDecay', 33], ['AuxEnvRelease', 34],
  ['AuxEnvTrigger', 35], ['Lfo1Rate', 36], ['Lfo2Rate', 37], ['Lfo1Trigger', 38],
  ['Lfo2Trigger', 39], ['Lag0In', 40], ['Lag1In', 41], ['SummingAmp', 42],
  ['Switch', 43], ['AbsoluteValue', 44], ['Diode', 45], ['FlipFlop', 46],
  ['Quantizer', 47], ['Gain4x', 48], ['Cord0to23Amount', 49],
] as const;

export const EOS_CORD_SOURCES: readonly number[] = EOS_CORD_SOURCE_TERMS.map(([, id]) => id);
export const EOS_CORD_DESTINATIONS: readonly number[] =
  EOS_CORD_DESTINATION_TERMS.map(([, id]) => id);
export const EOS_CORD_SOURCE_NAMES: Readonly<Record<number, string>> =
  Object.fromEntries(EOS_CORD_SOURCE_TERMS.map(([name, id]) => [id, name]));
export const EOS_CORD_DESTINATION_NAMES: Readonly<Record<number, string>> =
  Object.fromEntries(EOS_CORD_DESTINATION_TERMS.map(([name, id]) => [id, name]));

export interface EmuEosCord {
  slot: number;
  source: number;
  destination: number;
  amount: number;
}

export interface EmuEosZone {
  index: number;
  waveId: string;
  lowKey: number;
  highKey: number;
  lowVel: number;
  highVel: number;
  rootKey: number;
  coarseTune: number;
  fineTuneCents: number;
  volumeDb: number;
  pan50: number;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  layer: number; // 0 primary, 1 secondary (convención derivada del corte)
  flags: number; // convención propia: bit0 mute, bit1 solo, bit2 switch
  velToLevel: number;
  velToPitchCents: number;
  velToCutoff: number;
}

export interface EmuEosBankBlock {
  engineTypeId: 'eos_synth';
  schemaVersion: 1;
  measuredHardware: false;
  tolerance: 'sin medir';
  sourceFormat: string;
  presetName: string;
  stateJson: string;
  zones: EmuEosZone[];
  cords: EmuEosCord[];
  provenance: { sourceFormat: string; sourcePreset: string; measuredHardware: false; tolerance: 'sin medir' };
}

/** Defaults derivados del contrato emu_eos_parameter_spec.json; ninguno es medido. */
const DERIVED_STATE: Record<string, number> = {
  voicePolyphony: 32, voiceLevelDb: 0, voicePan: 0,
  filterCutoffHz: 8500, filterResonance: 0.18, filterEnvDepth: 0, auxEnvDepth: 0,
  lfo1Rate: 2.4, lfo1Depth: 0, velToCutoff: 0, ampSustain: 0.18,
  ampA1Rate: 34, ampA2Rate: 44, ampD1Rate: 58,
  ampD2Rate: 66, ampR1Rate: 74, ampR2Rate: 82,
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

function mapZone(region: ParsedImportRegion, index: number, sampleNameToWaveId: Map<string, string>): EmuEosZone {
  const detune = Number.isFinite(region.detuneCents) ? region.detuneCents : 0;
  const coarseTune = Math.trunc(detune / 100);
  const loopMode = region.loopMode;
  return {
    index,
    waveId: sampleNameToWaveId.get(region.sampleName) || region.sampleName,
    lowKey: clamp(region.lowKey, 0, 127),
    highKey: clamp(region.highKey, 0, 127),
    lowVel: clamp(region.lowVel, 1, 127),
    highVel: clamp(region.highVel, 1, 127),
    rootKey: clamp(region.rootKey, 0, 127),
    coarseTune,
    fineTuneCents: detune - coarseTune * 100,
    volumeDb: clamp(region.volumeDb, -96, 10),
    pan50: clamp(region.pan, -50, 50),
    loop: loopMode === 'loop_continuous' || loopMode === 'loop_sustain',
    loopStart: Math.max(0, Math.trunc(region.loopStart ?? 0)),
    loopEnd: Math.max(1, Math.trunc(region.loopEnd ?? 1023)),
    layer: /_secondary_/.test(region.id) ? 1 : 0,
    // Ningún flag del contenedor se presenta como flag del hardware.
    flags: 0,
    velToLevel: clamp(region.velToVolumeDepth ?? 0, -1, 1),
    velToPitchCents: clamp(region.velToPitchCents ?? 0, -1200, 1200),
    velToCutoff: clamp((region.filterOverride?.velToFilterCents ?? 0) / 1200, -1, 1),
  };
}

/** 24 slots neutros; las rutas no declaradas se emiten como inactivas. */
function mapCords(inputs: readonly Partial<EmuEosCord>[]): EmuEosCord[] {
  const cords: EmuEosCord[] = Array.from({ length: EOS_CORD_COUNT }, (_, slot) => ({
    slot, source: 0, destination: 0, amount: 0,
  }));
  for (const input of inputs) {
    const slot = Math.trunc(input.slot ?? -1);
    if (!Number.isInteger(slot) || slot < 0 || slot >= EOS_CORD_COUNT) continue;
    const source = Math.trunc(input.source ?? 0);
    const destination = Math.trunc(input.destination ?? 0);
    const amount = clamp(input.amount ?? 0, -1, 1);
    const declared = EOS_CORD_SOURCES.includes(source)
      && EOS_CORD_DESTINATIONS.includes(destination);
    cords[slot] = declared
      ? { slot, source, destination, amount }
      : { slot, source: 0, destination: 0, amount: 0 };
  }
  return cords;
}

export function buildEmuEosBlock(
  preset: ParsedSamplerPreset,
  sampleNameToWaveId: Map<string, string>,
  sourceFormat = 'e5p1',
  cordInputs: readonly Partial<EmuEosCord>[] = [],
): EmuEosBankBlock {
  const state = { ...DERIVED_STATE };
  if (Number.isFinite(preset.polyphony)) state.voicePolyphony = clamp(preset.polyphony!, 1, 32);
  return {
    engineTypeId: EOS_ENGINE_TYPE,
    schemaVersion: 1,
    measuredHardware: false,
    tolerance: EOS_TOLERANCE,
    sourceFormat,
    presetName: preset.presetName,
    stateJson: JSON.stringify(state),
    zones: preset.regions.slice(0, EOS_ZONE_LIMIT).map((r, i) => mapZone(r, i, sampleNameToWaveId)),
    cords: mapCords(cordInputs),
    provenance: {
      sourceFormat,
      sourcePreset: preset.presetName,
      measuredHardware: false,
      tolerance: EOS_TOLERANCE,
    },
  };
}
