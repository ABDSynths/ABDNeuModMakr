// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule layer entries (capas 01..05)
// ─────────────────────────────────────────────────────────

import {
  serializeCanonicalMapScript,
  serializeMName,
  type ZipEntryInput,
} from '@abdsynths/shared/formats/neuron';
import { basename } from '../pathUtils.ts';
import type { ZoneBinaryPair } from '../dsp/PipelineRunner.ts';
import type { CapsuleLayerId } from '../types.ts';
import {
  EXPANDED_MODEL_V2_CAPSULE_PATH,
  serializeExpandedModel,
} from '../expandedModelWriter.ts';
import type { CapsuleBuildContext } from './buildContext.ts';
import type { TimeCapsuleBuildInput } from './types.ts';

function binaryPairs(layerId: CapsuleLayerId, pairs: readonly ZoneBinaryPair[]): ZipEntryInput[] {
  const out: ZipEntryInput[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const srcPrefix = String(i + 1).padStart(6, '0');
    out.push({ path: `${layerId}/${srcPrefix}.scape`, data: pairs[i].scapeBinary });
    out.push({ path: `${layerId}/${srcPrefix}.sphere`, data: pairs[i].sphereBinary });
  }
  return out;
}

export function buildLayerEntries(
  input: TimeCapsuleBuildInput,
  ctx: CapsuleBuildContext
): Record<CapsuleLayerId, ZipEntryInput[]> {
  const layerEntries: Record<CapsuleLayerId, ZipEntryInput[]> = {
    '01_raw_source': [],
    '02_legacy_original': [],
    '03_enhanced_audio': [],
    '04_classic_enhanced': [],
    '05_extended_model': [],
  };

  // ── Layer 01: 01_raw_source/ ────────────────────────────
  if (input.rawSourceSamples && input.rawSourceSamples.size > 0) {
    for (const [sampleName, ab] of input.rawSourceSamples.entries()) {
      const cleanName = basename(sampleName) || sampleName;
      layerEntries['01_raw_source'].push({
        path: `01_raw_source/${cleanName}`,
        data: new Uint8Array(ab),
      });
    }
    const nativeMapJson = JSON.stringify(
      {
        schemaVersion: '1.0',
        layer: '01_raw_source',
        zones: input.zones,
        extendedRegions: ctx.extRegions,
        sampleNames: Array.from(input.rawSourceSamples.keys()),
      },
      null,
      2
    );
    layerEntries['01_raw_source'].push({
      path: '01_raw_source/native_map.json',
      data: nativeMapJson,
    });
  }

  // ── Layer 02: 02_legacy_original/ ───────────────────────
  if (input.legacyOriginalBundle && input.legacyOriginalBundle.zoneBinaries.length > 0) {
    const leg = input.legacyOriginalBundle;
    layerEntries['02_legacy_original'].push({
      path: '02_legacy_original/MName',
      data: serializeMName(leg.name.slice(0, 11) || ctx.legacyMName),
    });
    layerEntries['02_legacy_original'].push({
      path: '02_legacy_original/map.script',
      data: serializeCanonicalMapScript(leg.zones, leg.mapScriptVersion),
    });
    layerEntries['02_legacy_original'].push(
      ...binaryPairs('02_legacy_original', leg.zoneBinaries)
    );
  }

  // ── Layer 03: 03_enhanced_audio/ (24-bit / 96.000 Hz Master Wave) ──
  if (input.enhancedAudioSamples && input.enhancedAudioSamples.size > 0) {
    for (const [sampleName, ab] of input.enhancedAudioSamples.entries()) {
      const cleanName = basename(sampleName) || sampleName;
      layerEntries['03_enhanced_audio'].push({
        path: `03_enhanced_audio/${cleanName}`,
        data: new Uint8Array(ab),
      });
    }
  }

  // ── Layer 04: 04_classic_enhanced/ ──────────────────────
  const classicBins = input.classicEnhancedBinaries ?? [];
  if (classicBins.length > 0 || input.zones.length > 0) {
    layerEntries['04_classic_enhanced'].push({
      path: '04_classic_enhanced/MName',
      data: serializeMName(ctx.legacyMName),
    });
    layerEntries['04_classic_enhanced'].push({
      path: '04_classic_enhanced/map.script',
      data: serializeCanonicalMapScript(input.zones, input.mapScriptVersion),
    });
    layerEntries['04_classic_enhanced'].push(
      ...binaryPairs('04_classic_enhanced', classicBins)
    );
  }

  // ── Layer 05: 05_extended_model/ ────────────────────────
  layerEntries['05_extended_model'].push({
    path: '05_extended_model/model.nmmodel',
    data: ctx.nmModelJson,
  });
  if (input.expandedModelV2 !== undefined) {
    layerEntries['05_extended_model'].push({
      path: EXPANDED_MODEL_V2_CAPSULE_PATH,
      data:
        typeof input.expandedModelV2 === 'string'
          ? input.expandedModelV2
          : serializeExpandedModel(input.expandedModelV2),
    });
  }
  layerEntries['05_extended_model'].push({
    path: '05_extended_model/extended_map.json',
    data: JSON.stringify(
      {
        schemaVersion: '1.0',
        layer: '05_extended_model',
        slot: ctx.slot,
        modelName: ctx.fullName,
        classicModelName: ctx.legacyMName,
        workingMode: input.processConfig.workingMode ?? 'classic',
        dspAlgorithm: input.processConfig.dspAlgorithm ?? 'legacy',
        masterWaveConfig: input.processConfig.masterWaveConfig,
        detectedInstrumentCategory: input.detectedInstrumentCategory,
        hasCoverArtwork: ctx.coverWebpBytes !== null,
        coverPath: ctx.coverWebpBytes ? '05_extended_model/cover.webp' : undefined,
        extendedRegions: ctx.extRegions,
        articulation: ctx.articulation,
      },
      null,
      2
    ),
  });
  if (ctx.coverWebpBytes && ctx.coverWebpBytes.byteLength > 0) {
    layerEntries['05_extended_model'].push({
      path: '05_extended_model/cover.webp',
      data: ctx.coverWebpBytes,
    });
  }

  return layerEntries;
}
