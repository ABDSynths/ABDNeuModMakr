import type {
  AiAssistanceConfig,
  CommonPlaybackDefaults,
  ExtendedModelMetadata,
  GeneratedModel,
  KeyMappingMode,
  MasterWaveConfig,
  ModelCoverArtwork,
  Session,
  TargetFormat,
  UnifiedSurfaceUiConfig,
} from '../../types.ts';
import { sanitizeImportedProcessConfig } from '../../sessionSchema.ts';
import { cloneArticulation, syncExtendedRegionsFromClassicZones } from '../../extendedAdapter.ts';
import { convertLegacyModelToModern } from '@abdsynths/shared/formats/neuron';
import { buildTimeCapsuleEntries, type extractTimeCapsuleFromFiles } from '../../timeCapsule.ts';
import type { ModelImportHost } from './types.ts';
import type { BuiltZoneArtifacts, ParsedNeuronBundle } from './legacyZoneBuilder.ts';

export type ExtractedTimeCapsule = Awaited<ReturnType<typeof extractTimeCapsuleFromFiles>>;

export async function hydrateImportedSessionAndCapsule(
  host: ModelImportHost,
  session: Session,
  bundle: ParsedNeuronBundle,
  extracted: ExtractedTimeCapsule,
  artifacts: BuiltZoneArtifacts,
  inferredParamSet: number,
  inferredComplexity: number
): Promise<GeneratedModel> {
  const { newZones, zonesAnalysis, zoneBinaries } = artifacts;
  const assetStore = host.getAssetStore();
  const importedBinaries = host.getImportedBinaries();

  const neuronikModelJson =
    extracted.extendedModelJson ??
    bundle.neuronikModelJson ??
    convertLegacyModelToModern(bundle);

  const hasRawSourcesInCapsule = extracted.rawSourceSamples.size > 0;
  if (
    extracted.legacyOriginalFiles.length > 0 ||
    (!extracted.isTimeCapsule &&
      !hasRawSourcesInCapsule &&
      zoneBinaries.length > 0 &&
      bundle.spheres.size > 0)
  ) {
    for (const [sName, impRec] of importedBinaries.entries()) {
      assetStore.setLegacyOriginalSample({
        sampleName: sName,
        scapeBinary: impRec.scapeBinary,
        sphereBinary: impRec.sphereBinary,
        origParameterSet: impRec.origParameterSet,
        complexity: impRec.complexity,
      });
    }
    assetStore.setLegacyOriginalSlotBundle({
      slot: bundle.slot,
      name: bundle.name,
      zones: newZones,
      mapScriptVersion: {
        major: bundle.mapScript.versionMajor,
        minor: bundle.mapScript.versionMinor,
        build: bundle.mapScript.versionBuild,
        lineEnding: '\n',
      },
      zoneBinaries,
    });
  }

  session.name = extracted.manifest?.modelName ?? bundle.name;
  session.zones = newZones;
  session.extendedRegions = extracted.manifest?.extendedRegions?.length
    ? structuredClone(extracted.manifest.extendedRegions)
    : syncExtendedRegionsFromClassicZones(newZones);
  if (extracted.manifest?.articulation) {
    session.articulation = cloneArticulation(extracted.manifest.articulation);
  }
  if (extracted.manifest?.detectedInstrumentCategory) {
    session.detectedInstrumentCategory = extracted.manifest.detectedInstrumentCategory;
  }

  // S3/S6: sanitize untrusted manifest.json processConfig
  const mpc = sanitizeImportedProcessConfig(extracted.manifest?.processConfig, bundle.slot);
  session.processConfig = {
    modelName: extracted.manifest?.modelName ?? bundle.name,
    expandedName: mpc.expandedName as string | undefined,
    modelNumber: bundle.slot,
    sublibrary: mpc.sublibrary as string | undefined,
    sublibraryOrdinal: mpc.sublibraryOrdinal as number | undefined,
    parameterSet: (mpc.parameterSet as number | undefined) ?? inferredParamSet,
    complexity: (mpc.complexity as number | undefined) ?? inferredComplexity,
    targetFormat: (mpc.targetFormat as TargetFormat | undefined) ?? 'legacy-neuron',
    workingMode: mpc.workingMode as 'classic' | 'extended' | undefined,
    keyMappingMode: mpc.keyMappingMode as KeyMappingMode | undefined,
    dspAlgorithm: mpc.dspAlgorithm as 'legacy' | 'enhanced' | undefined,
    masterWaveConfig: mpc.masterWaveConfig as MasterWaveConfig | undefined,
    commonPlayback: mpc.commonPlayback as CommonPlaybackDefaults | undefined,
    coverArtwork: (mpc.coverArtwork as ModelCoverArtwork | null | undefined) ?? null,
    aiConfig: mpc.aiConfig as AiAssistanceConfig | undefined,
    extendedMetadata: mpc.extendedMetadata as ExtendedModelMetadata | undefined,
    unifiedSurfaceConfig: mpc.unifiedSurfaceConfig as UnifiedSurfaceUiConfig | undefined,
  };

  const { manifest: builtManifest, provenance: builtProvenance } = buildTimeCapsuleEntries({
    slot: bundle.slot,
    modelName: session.name,
    processConfig: session.processConfig,
    zones: newZones,
    extendedRegions: session.extendedRegions,
    articulation: session.articulation,
    detectedInstrumentCategory: session.detectedInstrumentCategory,
    rawSourceSamples: assetStore.getAllRawSourcesSync(),
    legacyOriginalBundle: assetStore.getLegacyOriginalSlotBundleSync(bundle.slot),
    enhancedAudioSamples: assetStore.getAllEnhancedAudioSync(),
    classicEnhancedBinaries: zoneBinaries,
    mapScriptVersion: {
      major: bundle.mapScript.versionMajor,
      minor: bundle.mapScript.versionMinor,
      build: bundle.mapScript.versionBuild,
      lineEnding: '\n',
    },
    neuronikModelJson,
    expandedModelV2: extracted.expandedModelV2Json ?? undefined,
    previousProvenance: extracted.provenance ?? undefined,
  });

  session.provenance = builtProvenance;
  session.dirty = false;
  session.modifiedAt = new Date().toISOString();

  assetStore.setCapsuleRecord({
    slot: bundle.slot,
    modelName: session.name,
    manifest: builtManifest,
    provenance: builtProvenance,
    classicEnhancedBinaries: zoneBinaries,
    extendedModelJson: neuronikModelJson,
    updatedAt: builtProvenance.updatedAt,
  });

  const model: GeneratedModel = {
    slot: bundle.slot,
    name: session.name,
    zoneCount: newZones.length,
    complexity: session.processConfig.complexity,
    parameterSet: session.processConfig.parameterSet,
    createdAt: new Date().toISOString(),
    path: `Models/${String(bundle.slot).padStart(3, '0')}.model`,
    targetFormat: 'dual',
    zonesAnalysis,
    neuronikModelJson,
    provenance: builtProvenance,
    coverWebpDataUrl: session.processConfig.coverArtwork?.webpDataUrl,
  };

  host.getBank().registerImportedBundle(bundle.slot, zoneBinaries, {
    major: bundle.mapScript.versionMajor,
    minor: bundle.mapScript.versionMinor,
    build: bundle.mapScript.versionBuild,
    lineEnding: '\n',
  }, model);

  host.persist();
  host.emit({ type: 'session-changed', session });
  host.emit({ type: 'process-complete', model });
  const bank = await host.loadBank();
  host.emit({ type: 'bank-updated', bank });
  return model;
}
