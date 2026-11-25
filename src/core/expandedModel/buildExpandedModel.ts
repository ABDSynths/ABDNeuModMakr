import {
  AXIONIK_EXPANDED_MODEL_CONTRACT_VERSION,
  deriveRequiredCaps,
  type AxionikAiStep,
  type AxionikExpandedModel,
  type AxionikHybridTransient,
  type AxionikSpectralModel,
  type AxionikUnifiedSpectralSurface,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { buildUnifiedSpectralSurface } from '../dsp/UnifiedSpectralSurface.ts';
import { slugifyModelName } from '../modelSlug.ts';
import { basename } from '../pathUtils.ts';
import { mapArticulation } from './articulationMapper.ts';
import { mapRegion } from './regionMapper.ts';
import { buildExpandedMorphSpace, buildExpandedResynators } from './resynatorsAndMorph.ts';
import { buildSpectralModel } from './spectralModelBuilder.ts';
import { clamp, roundTo, type ExpandedModelWriterInput } from './types.ts';

/**
 * Builds a loadable Axionik Expanded Model v2 document from capsule data.
 * Throws on an empty spectral source; every other section degrades to a
 * documented neutral default so the document always validates.
 */
export function buildAxionikExpandedModel(
  input: ExpandedModelWriterInput
): AxionikExpandedModel {
  const fullName = (input.expandedName ?? input.modelName).trim() || 'UNTITLED';
  const populateAdvanced = input.populateAdvancedSpectralExtensions === true;
  const spectral = buildSpectralModel(
    input.spectral,
    input.pitchTrackHz,
    input.formantProfileSt,
    populateAdvanced
  );

  let spectralBySample: Record<string, AxionikSpectralModel> | undefined;
  if (input.spectralBySample && Object.keys(input.spectralBySample).length > 0) {
    spectralBySample = {};
    for (const [sampleKey, src] of Object.entries(input.spectralBySample)) {
      const ref = basename(sampleKey) || sampleKey;
      spectralBySample[ref] = buildSpectralModel(src, undefined, undefined, populateAdvanced);
    }
  }

  const derivedDefaultTransient: AxionikHybridTransient | undefined =
    input.defaultHybridTransient ??
    (input.hasHybridTransient
      ? {
          durationMs: roundTo(clamp(input.acousticDescriptors?.attackMs ?? 24, 8, 80), 2),
          crossfadeMs: 6,
          gainDb: 0,
          onsetFrame: 0,
          spliceFrameIndex: Math.min(1, Math.max(0, spectral.frameCount - 1)),
        }
      : undefined);

  const regions = input.regions.map((r) => {
    const ref = basename(r.sampleName) || r.sampleName;
    const regionTransient =
      input.hybridTransientBySample?.[ref] ??
      input.hybridTransientBySample?.[r.sampleName] ??
      derivedDefaultTransient;
    return mapRegion(r, regionTransient);
  });
  const expandedFilters = input.expandedFilters ?? [];
  const expandedFx = input.expandedFx ?? [];
  const aiSteps: AxionikAiStep[] = (input.aiSteps ?? []).map((s) => ({ ...s }));
  const maxChannels = regions.reduce((m, r) => Math.max(m, r.channels ?? 1), 1);
  const hasNonLegacyFilter = expandedFilters.some((f) => f.type !== 'legacy-neuron');
  const maxPartialCountAcrossSamples = spectralBySample
    ? Object.values(spectralBySample).reduce((m, s) => Math.max(m, s.partialCount), spectral.partialCount)
    : spectral.partialCount;
  const hasAnyHybridTransient =
    input.hasHybridTransient === true || regions.some((r) => r.hybridTransient !== undefined);
  const hasAnyFormantSplit =
    (spectral.pitchTrackHz?.length ?? 0) > 0 ||
    (spectral.formantProfileSt?.length ?? 0) > 0 ||
    spectral.frames.some((fr) => (fr.formantEnvelopeDb?.length ?? 0) > 0);

  const requiredCaps =
    input.requiredCapsOverride ??
    deriveRequiredCaps({
      partialCount: maxPartialCountAcrossSamples,
      hasPitchFormantSplit: hasAnyFormantSplit,
      morphDims: input.morphSpace?.dims ?? 0,
      hasLatentRef: input.latentRef !== undefined || input.morphSpace?.latentRef !== undefined,
      maxChannels,
      hasHybridTransient: hasAnyHybridTransient,
      hasNonLegacyFilter,
      hasFx: expandedFx.length > 0,
      hasAi: aiSteps.length > 0,
    });

  const uiSurfCfg = input.processConfig.unifiedSurfaceConfig;
  const resynators = buildExpandedResynators(input);
  const dspAlgorithm = input.processConfig.dspAlgorithm ?? 'legacy';
  const shouldBuildUnifiedSurface =
    input.buildUnifiedSurface ??
    (populateAdvanced || regions.length > 1 || Boolean(spectralBySample) || Boolean(uiSurfCfg));

  const unifiedSurface: AxionikUnifiedSpectralSurface | undefined = shouldBuildUnifiedSurface
    ? buildUnifiedSpectralSurface({
        regions,
        primarySpectral: spectral,
        spectralBySample,
        detectedCategory: input.detectedInstrumentCategory,
        resolutionStrategy: input.surfaceResolutionStrategy ?? uiSurfCfg?.resolutionStrategy ?? 'auto',
        complexity: input.processConfig.complexity,
        topologyOverride: input.surfaceTopologyOverride ?? uiSurfCfg?.topologyMode ?? 'auto',
        tempoSync: uiSurfCfg?.tempoSync,
      })
    : undefined;

  if (unifiedSurface && uiSurfCfg?.includeOutliers === true) {
    for (const node of unifiedSurface.nodes) {
      node.isTimbralOutlier = false;
    }
    delete unifiedSurface.outlierNodeIds;
  }

  const morphSpace = buildExpandedMorphSpace(input);
  const doc: AxionikExpandedModel = {
    schemaVersion: AXIONIK_EXPANDED_MODEL_CONTRACT_VERSION,
    identity: {
      slug: slugifyModelName(fullName),
      expandedName: fullName,
      modelName: (input.processConfig.modelName || fullName).slice(0, 11),
      engineMin: input.engineMin ?? 'expanded',
      requiredCaps,
    },
    spectral,
    ...(spectralBySample ? { spectralBySample } : {}),
    ...(unifiedSurface ? { unifiedSurface } : {}),
    regions,
    articulation: mapArticulation(input.articulation, expandedFilters, expandedFx),
    resynators,
    analysis: {
      algorithm:
        maxPartialCountAcrossSamples > 64
          ? 'hd'
          : dspAlgorithm === 'enhanced'
            ? 'enhanced'
            : 'legacy',
      complexity: clamp(Math.round(input.processConfig.complexity), 1, 10),
      parameterSet: clamp(Math.round(input.processConfig.parameterSet), 0, 9),
      category: input.detectedInstrumentCategory,
      qualityScore: input.qualityScore ? roundTo(clamp(input.qualityScore.overallScore, 0, 100), 2) : undefined,
      descriptorsRef: input.descriptorsRef,
    },
    classic: {
      modelName: (input.processConfig.modelName || fullName).slice(0, 11),
      mapScriptRef: input.classicMapScriptRef ?? '04_classic_enhanced/map.script',
      scapeSphereRefs: input.classicScapeSphereRefs ?? [],
    },
    ...(morphSpace ? { morphSpace } : {}),
    ...(aiSteps.length > 0 ? { aiChain: aiSteps } : {}),
  };
  return doc;
}

/** Serializes the document exactly as stored in the capsule (`JSON`, 2 spaces). */
export function serializeExpandedModel(doc: AxionikExpandedModel): string {
  return JSON.stringify(doc, null, 2);
}
