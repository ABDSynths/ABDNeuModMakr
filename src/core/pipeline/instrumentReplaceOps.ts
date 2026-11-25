// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Transactional Instrument Replacement (P1.1 / C4)
//
// Single atomic CoreService mutation path replacing all direct UI edits
// to `session.zones`, `session.extendedRegions`, `session.articulation`
// and `session.processConfig` (Chopper, Recorder, UniversalImport, Wizard).
// Guarantees pre-mutation validation, Undo snapshot BEFORE buffer
// registration, classic <-> extended sync, cache invalidation and markDirty.
// ─────────────────────────────────────────────────────────

import type {
  ExtendedModelMetadata,
  ExtendedRegion,
  KeyMappingMode,
  Session,
  SfzIntrospectionReport,
  SynthArticulationConfig,
  WorkingMode,
  Zone,
} from '../types.ts';
import type { PipelineContext } from './types.ts';
import {
  cloneExtendedRegion,
  projectExtendedRegionsToClassicZones,
  syncExtendedRegionsFromClassicZones,
} from '../extendedAdapter.ts';
import { sanitizeArticulation, sanitizeSfzIntrospection } from '../sessionSchema.ts';
import { clampInt } from '../dsp/DspMath.ts';
import { registerSampleBuffer } from './sampleBufferOps.ts';
import { pushHistory } from './sessionHistoryOps.ts';
import { markDirty } from './persistenceOps.ts';

export interface ReplaceSessionInstrumentInput {
  historyLabel: string;
  audioBuffers?:
    | Map<string, ArrayBuffer>
    | ReadonlyArray<{ name: string; buffer: ArrayBuffer }>;
  zones?: Zone[];
  extendedRegions?: ExtendedRegion[];
  sessionName?: string;
  modelName?: string;
  expandedName?: string;
  parameterSet?: number;
  workingMode?: WorkingMode;
  keyMappingMode?: KeyMappingMode;
  detectedInstrumentCategory?: string;
  articulation?: SynthArticulationConfig;
  extendedMetadata?: Partial<ExtendedModelMetadata>;
  sfzIntrospection?: SfzIntrospectionReport | null;
}

export function replaceSessionInstrument(
  ctx: PipelineContext,
  input: ReplaceSessionInstrumentInput
): Session {
  const session = ctx.state.session;
  if (!session) throw new Error('No active session');

  const rawZones = input.zones ?? [];
  const rawRegions = input.extendedRegions ?? [];
  if (rawZones.length === 0 && rawRegions.length === 0) {
    throw new Error('Cannot replace session instrument with empty zones and regions');
  }

  let nextZones: Zone[];
  let nextRegions: ExtendedRegion[];
  if (rawZones.length > 0 && rawRegions.length > 0) {
    nextZones = rawZones.map((z) => ({ ...z }));
    nextRegions = rawRegions.map(cloneExtendedRegion);
  } else if (rawZones.length > 0) {
    nextZones = rawZones.map((z) => ({ ...z }));
    nextRegions = syncExtendedRegionsFromClassicZones(nextZones);
  } else {
    nextRegions = rawRegions.map(cloneExtendedRegion);
    nextZones = projectExtendedRegionsToClassicZones(nextRegions, session.zones).zones;
  }

  const nextArticulation = input.articulation
    ? sanitizeArticulation(input.articulation)
    : undefined;
  const nextSfzIntrospection =
    input.sfzIntrospection === null
      ? null
      : input.sfzIntrospection !== undefined
        ? sanitizeSfzIntrospection(input.sfzIntrospection)
        : undefined;

  // Record Undo snapshot BEFORE registering incoming audio buffers so
  // `pushHistory` -> `pruneOrphanBuffers` does not evict unreferenced audio.
  pushHistory(ctx, input.historyLabel);

  const bufferEntries: Array<[string, ArrayBuffer]> = input.audioBuffers
    ? input.audioBuffers instanceof Map
      ? Array.from(input.audioBuffers.entries())
      : input.audioBuffers.map((s) => [s.name, s.buffer])
    : [];

  for (const [name, buf] of bufferEntries) {
    try {
      registerSampleBuffer(ctx, name, buf);
    } catch {
      ctx.state.sampleBuffers.set(name, buf);
    }
  }

  ctx.state.spectralCache.clear();
  ctx.state.ribbonEnvelopeCache.clear();

  session.zones = nextZones;
  session.extendedRegions = nextRegions;

  if (input.sessionName !== undefined && input.sessionName.trim()) {
    session.name = input.sessionName.trim();
  }
  if (input.workingMode !== undefined) {
    session.processConfig.workingMode = input.workingMode;
  }
  if (input.keyMappingMode !== undefined) {
    session.processConfig.keyMappingMode = input.keyMappingMode;
  }
  if (input.detectedInstrumentCategory !== undefined) {
    session.detectedInstrumentCategory = input.detectedInstrumentCategory;
  }
  if (input.expandedName !== undefined && input.expandedName.trim()) {
    session.processConfig.expandedName = input.expandedName.trim();
  }
  if (input.modelName !== undefined && input.modelName.trim()) {
    const maxLen = session.processConfig.targetFormat === 'modern-neural' ? 32 : 11;
    const trimmed = input.modelName.trim().slice(0, maxLen);
    if (trimmed) session.processConfig.modelName = trimmed;
  }
  if (input.parameterSet !== undefined && Number.isFinite(input.parameterSet)) {
    session.processConfig.parameterSet = clampInt(input.parameterSet, 0, 9);
  }
  if (nextArticulation) {
    session.articulation = nextArticulation;
  }
  if (input.extendedMetadata) {
    const mergedMeta: ExtendedModelMetadata = {
      ...(session.processConfig.extendedMetadata ?? {}),
    };
    for (const [k, v] of Object.entries(input.extendedMetadata)) {
      if (v !== undefined) {
        (mergedMeta as Record<string, unknown>)[k] = v;
      }
    }
    session.processConfig.extendedMetadata = mergedMeta;
  }
  if (nextSfzIntrospection === null) {
    session.sfzIntrospection = undefined;
  } else if (nextSfzIntrospection !== undefined) {
    session.sfzIntrospection = nextSfzIntrospection;
  }

  ctx.ensureZoneDemoBuffers(session.zones);
  markDirty(ctx);
  return session;
}
