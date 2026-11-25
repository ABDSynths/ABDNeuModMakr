// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 5 Compilation & Time Capsule Packaging
// ─────────────────────────────────────────────────────────

import { classifyPresetCategory } from '@abdsynths/shared/formats/sampler';
import { runMultiZonePipeline, type ZoneWavPayload } from '../../dsp/PipelineRunner.ts';
import { buildTimeCapsuleEntries } from '../../timeCapsule.ts';
import type { ProcessConfig, Zone } from '../../types.ts';
import type { BatchConfig, BatchModelCandidate } from '../types.ts';
import { deliverCompiledCapsule } from './exportDestination.ts';
import type { BatchQueueRuntimeHost } from './types.ts';

/**
 * Executes spectral STFT analysis, .scape/.sphere binary compilation,
 * Time Capsule packaging, and destination delivery for a prepared job workspace.
 */
export async function compileAndExportStagedJob(
  host: BatchQueueRuntimeHost,
  job: BatchModelCandidate,
  zones: Zone[],
  rawSamples: Map<string, ArrayBuffer>,
  midiPatternFile: { name: string; buffer: ArrayBuffer } | null,
  config: BatchConfig
): Promise<void> {
  // Dual naming: Classic MName strictly <= 11 ASCII chars; Extended preserves full name
  const fullExpandedName = (job.name || 'Untitled').trim() || 'Untitled';
  const classicShortName = fullExpandedName.slice(0, 11).trim() || 'UNTITLED';

  const sampleNames = Array.from(rawSamples.keys());
  const nameHint = classifyPresetCategory(fullExpandedName, sampleNames);
  if (!job.detectedCategory || job.detectedCategory === 'Auto' || job.detectedCategory === 'vintage') {
    job.detectedCategory = nameHint.category;
    if (!job.suggestedParameterSet) {
      job.suggestedParameterSet = nameHint.parameterSet;
    }
  }

  const complexity =
    config.complexityStrategy === 'auto'
      ? job.suggestedComplexity || 8
      : config.complexityStrategy;

  const parameterSet = config.autoAcousticClassification
    ? job.suggestedParameterSet ?? nameHint.parameterSet ?? 0
    : 0;

  const procConfig: ProcessConfig = {
    modelNumber: 1,
    modelName: classicShortName,
    expandedName: fullExpandedName,
    complexity,
    parameterSet,
    targetFormat: config.targetFormat,
    dspAlgorithm: config.dspAlgorithm,
    workingMode: 'extended',
    keyMappingMode: config.keyMappingMode,
    coverArtwork: job.coverArtwork || undefined,
    extendedMetadata: {
      category: job.detectedCategory || nameHint.category,
    },
  };

  const payloads: ZoneWavPayload[] = zones.map((zone) => {
    const sName = zone.sampleLow || `Zone_${zone.rootKey}.wav`;
    const wavBuffer = rawSamples.get(sName) || rawSamples.values().next().value;
    if (!wavBuffer) {
      throw new Error(`Missing audio buffer for sample "${sName}" in model "${job.name}"`);
    }
    return { zone, wavBuffer };
  });

  job.progressPct = Math.max(job.progressPct, 65);
  host.emit('progress', host.getProgressState());

  const result = await runMultiZonePipeline(
    payloads,
    procConfig,
    (p) => {
      job.progressPct = 65 + Math.round((p.percent / 100) * 20);
      host.emit('progress', host.getProgressState());
    },
    () => host.isCancelled
  );

  const primaryAcousticCls = result.zonesAnalysis[0]?.classification;
  if (primaryAcousticCls && config.autoAcousticClassification) {
    if (!job.detectedCategory || job.detectedCategory === 'Auto' || job.detectedCategory === 'vintage') {
      job.detectedCategory = primaryAcousticCls.detectedCategory;
    }
    if (!job.suggestedParameterSet || nameHint.category === 'Synthesizer' || nameHint.category === 'vintage') {
      job.suggestedParameterSet = primaryAcousticCls.recommendedParameterSet;
      procConfig.parameterSet = primaryAcousticCls.recommendedParameterSet;
    }
    procConfig.extendedMetadata = {
      ...procConfig.extendedMetadata,
      category: job.detectedCategory,
    };
  }

  job.progressPct = 88;
  host.emit('progress', host.getProgressState());

  const includeResinator2 = config.checklistSelection?.steps.compileExtendedResinator2 !== false;
  const capsuleResult = buildTimeCapsuleEntries({
    slot: 1,
    modelName: fullExpandedName,
    processConfig: procConfig,
    zones,
    extendedRegions: job.extendedRegions,
    articulation: job.articulation,
    detectedInstrumentCategory: job.detectedCategory,
    rawSourceSamples: rawSamples,
    classicEnhancedBinaries: result.zoneBinaries,
    expandedModelV2: includeResinator2 ? result.expandedModelV2 : undefined,
  });

  job.progressPct = 95;
  host.emit('progress', host.getProgressState());

  await deliverCompiledCapsule(
    capsuleResult.entries,
    midiPatternFile,
    job,
    config,
    host.masterZipEntries
  );
}
