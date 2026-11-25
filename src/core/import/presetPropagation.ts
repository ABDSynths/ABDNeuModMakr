// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Preset Articulation & Metadata Propagation (P1.1 / C5)
//
// Builds canonical SynthArticulationConfig, ExtendedModelMetadata and
// typed import payloads from ParsedSamplerPreset fields (envelope, filter,
// pitchEnv, polyphony, pitchBend*, author, description, sfzIntrospection)
// so UniversalImportModal and MusicianWizard never drop parsed controls.
// ─────────────────────────────────────────────────────────

import type {
  ExtendedModelMetadata,
  ExtendedRegion,
  PitchEnvelopeConfig,
  RegionFilterConfig,
  SfzIntrospectionReport,
  SynthArticulationConfig,
  WorkingMode,
  Zone,
} from '../types.ts';
import { cloneArticulation, createDefaultArticulation } from '../extendedAdapter.ts';
import { sanitizeArticulation, sanitizeSfzIntrospection } from '../sessionSchema.ts';
import type { ParsedSamplerPreset } from './rawSamplerParsers.ts';

export type ParsedSamplerPresetWithIntrospection = ParsedSamplerPreset & {
  sfzIntrospection?: SfzIntrospectionReport;
};

export interface PresetArticulationSource {
  articulation?: SynthArticulationConfig;
  envelope?: { attack: number; decay: number; sustain: number; release: number; delay?: number; hold?: number };
  filter?: Partial<RegionFilterConfig>;
  pitchEnv?: Partial<PitchEnvelopeConfig>;
  polyphony?: number;
  pitchBendUpSt?: number;
  pitchBendDownSt?: number;
}

export interface PresetMetadataSource {
  category?: string;
  author?: string;
  description?: string;
  sourceFormat?: string;
  presetName?: string;
  metadata?: ExtendedModelMetadata;
}

export interface UniversalImportBankPayload extends PresetArticulationSource, PresetMetadataSource {
  presetName: string;
  modelName: string;
  category: string;
  parameterSet: number;
  classicZones: Zone[];
  extendedRegions: ExtendedRegion[];
  workingMode: WorkingMode;
  audioBuffers: Map<string, ArrayBuffer>;
  sfzIntrospection?: SfzIntrospectionReport;
}

export function buildArticulationFromParsedPreset(
  source: PresetArticulationSource
): SynthArticulationConfig | undefined {
  const hasAny =
    Boolean(source.articulation) ||
    Boolean(source.envelope) ||
    Boolean(source.filter) ||
    Boolean(source.pitchEnv) ||
    source.polyphony !== undefined ||
    source.pitchBendUpSt !== undefined ||
    source.pitchBendDownSt !== undefined;

  if (!hasAny) return undefined;

  const base = source.articulation
    ? cloneArticulation(source.articulation)
    : createDefaultArticulation();

  if (source.envelope) {
    base.ampEnvEnabled = true;
    base.ampEnv = {
      ...base.ampEnv,
      delaySec: source.envelope.delay ?? base.ampEnv.delaySec,
      attackSec: source.envelope.attack,
      holdSec: source.envelope.hold ?? base.ampEnv.holdSec,
      decaySec: source.envelope.decay,
      sustainLevel: source.envelope.sustain,
      releaseSec: source.envelope.release,
    };
  }

  if (source.filter) {
    base.filter = {
      ...base.filter,
      ...source.filter,
      enabled: source.filter.enabled ?? true,
    };
  }

  if (source.pitchEnv) {
    const existingPitchEnv = base.pitchEnv;
    base.pitchEnv = {
      enabled: source.pitchEnv.enabled ?? true,
      env: {
        ...(existingPitchEnv?.env ?? base.ampEnv),
        ...(source.pitchEnv.env ?? {}),
      },
      depthCents: source.pitchEnv.depthCents ?? existingPitchEnv?.depthCents ?? 0,
      ...((source.pitchEnv.velModDepth ?? existingPitchEnv?.velModDepth) !== undefined
        ? { velModDepth: source.pitchEnv.velModDepth ?? existingPitchEnv?.velModDepth }
        : {}),
    };
  }

  if (source.polyphony !== undefined) base.polyphony = source.polyphony;
  if (source.pitchBendUpSt !== undefined) base.pitchBendUpSt = source.pitchBendUpSt;
  if (source.pitchBendDownSt !== undefined) base.pitchBendDownSt = source.pitchBendDownSt;

  return sanitizeArticulation(base);
}

export function buildExtendedMetadataFromParsedPreset(
  source: PresetMetadataSource
): Partial<ExtendedModelMetadata> {
  const out: Partial<ExtendedModelMetadata> = { ...(source.metadata ?? {}) };
  if (source.category && source.category.trim()) {
    out.category = source.category.trim();
    if (!out.instrumentFamily) out.instrumentFamily = source.category.trim();
  }
  if (source.author && source.author.trim()) out.author = source.author.trim();
  if (source.description && source.description.trim()) out.description = source.description.trim();
  if (source.sourceFormat && source.sourceFormat.trim()) out.sourceFormat = source.sourceFormat.trim();
  if (source.presetName && source.presetName.trim()) out.sourcePresetName = source.presetName.trim();
  return out;
}

export function buildUniversalImportBankPayload(
  preset: ParsedSamplerPresetWithIntrospection,
  adapted: {
    classicZones: Zone[];
    extendedRegions: ExtendedRegion[];
    suggestedWorkingMode: WorkingMode;
    audioBuffers: Map<string, ArrayBuffer>;
  }
): UniversalImportBankPayload {
  const sfzIntrospection = preset.sfzIntrospection
    ? sanitizeSfzIntrospection(preset.sfzIntrospection)
    : undefined;

  return {
    presetName: preset.presetName,
    modelName: preset.modelName,
    category: preset.detectedCategory,
    parameterSet: preset.suggestedParameterSet,
    classicZones: adapted.classicZones,
    extendedRegions: adapted.extendedRegions,
    workingMode: adapted.suggestedWorkingMode,
    audioBuffers: adapted.audioBuffers,
    ...(preset.envelope ? { envelope: { ...preset.envelope } } : {}),
    ...(preset.filter ? { filter: { ...preset.filter } } : {}),
    ...(preset.pitchEnv ? { pitchEnv: { ...preset.pitchEnv } } : {}),
    ...(preset.polyphony !== undefined ? { polyphony: preset.polyphony } : {}),
    ...(preset.pitchBendUpSt !== undefined ? { pitchBendUpSt: preset.pitchBendUpSt } : {}),
    ...(preset.pitchBendDownSt !== undefined ? { pitchBendDownSt: preset.pitchBendDownSt } : {}),
    ...(preset.author ? { author: preset.author } : {}),
    ...(preset.description ? { description: preset.description } : {}),
    ...(preset.articulation ? { articulation: cloneArticulation(preset.articulation) } : {}),
    ...(preset.metadata ? { metadata: { ...preset.metadata } } : {}),
    sourceFormat: preset.sourceFormat ?? preset.format,
    ...(sfzIntrospection ? { sfzIntrospection } : {}),
  };
}
