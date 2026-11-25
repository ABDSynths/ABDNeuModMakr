import type { ExecutionEngineBadge, PipelineStepEngineContext } from '../../ai/aiHonesty.ts';
import type {
  AiAssistanceConfig,
  KeyMappingMode,
  PipelineChecklistSelection,
  PipelineStepId,
  SampleProcessingFlags,
  WorkingMode,
} from '../../types.ts';

export interface PipelineStepDescriptor {
  id: PipelineStepId;
  stepNumber: number;
  phase: 0 | 1 | 2 | 3;
  phaseTitle: string;
  title: string;
  description: string;
  /** True when the step cannot be unchecked by the user (mandatory for the current mode/source) */
  mandatory: boolean;
  /** False when the step is not applicable to the current mode/profile/source */
  enabled: boolean;
  /** Current checked state */
  checked: boolean;
  /** Reason pill shown when disabled or conditioned */
  conditionBadge?: string;
  /** Per-sample ledger summary (e.g. "8 pendientes · 2 ya aplicadas") */
  sampleLedgerBadge?: string;
  alreadyProcessedCount: number;
  pendingCount: number;
  /** Resolved execution engine badge (icon, color class, engine tag, model/API name) */
  engineBadge: ExecutionEngineBadge;
}

export interface BuildPipelineChecklistInput {
  workingMode: WorkingMode;
  keyMappingMode: KeyMappingMode;
  isBatchMode: boolean;
  totalModelsCount: number;
  totalSamplesCount: number;
  hasLegacyClassicOnlySources: boolean;
  hasUncoveredMidiKeys: boolean;
  hasExistingCoverArtwork: boolean;
  sampleNames: string[];
  sampleProcessingFlags?: Record<string, SampleProcessingFlags>;
  aiConfig?: AiAssistanceConfig;
  dspAlgorithm?: 'legacy' | 'enhanced';
  engineCtx: PipelineStepEngineContext;
  currentSelection?: PipelineChecklistSelection;
}

export function createDefaultPipelineChecklistSelection(
  input: Pick<
    BuildPipelineChecklistInput,
    | 'workingMode'
    | 'keyMappingMode'
    | 'hasLegacyClassicOnlySources'
    | 'aiConfig'
    | 'dspAlgorithm'
  > & {
    hasExistingCoverArtwork?: boolean;
    isCloudReady?: boolean;
    isBridgeConnected?: boolean;
  }
): PipelineChecklistSelection {
  const isClassic = input.workingMode === 'classic';
  const isDrum = input.keyMappingMode === 'drum';
  const isClassicChromatic = isClassic && !isDrum;
  const aiOn = Boolean(input.aiConfig?.enabled);
  const anyAiForCover = aiOn || Boolean(input.isCloudReady) || Boolean(input.isBridgeConnected);

  return {
    steps: {
      coverageMidi: isClassicChromatic,
      reconstructFromClassic: input.hasLegacyClassicOnlySources,
      sourceSeparation: Boolean(aiOn && input.aiConfig?.separation === 'ai'),
      trimSilence: true,
      deEsser: true,
      denoise: input.aiConfig?.denoise !== 'bypass',
      upsampleMasterWave: !isClassic || Boolean(aiOn && input.aiConfig?.masterWave === 'ai'),
      normalize: true,
      pitchAndLoop: !isDrum,
      acousticClassifier: input.aiConfig?.classifier !== 'manual',
      enhanceClassicModel: (input.dspAlgorithm ?? 'enhanced') === 'enhanced',
      compileClassicModel: true,
      compileExtendedResinator2: !isClassic,
      generateCoverArtwork: !isClassic && !input.hasExistingCoverArtwork && anyAiForCover,
      packageTimeCapsule: true,
    },
    skipAlreadyProcessedSamples: true,
    normalizeGroupRelativeForDrums: isDrum,
  };
}

export function countSampleFlag(
  sampleNames: string[],
  flagsMap: Record<string, SampleProcessingFlags> | undefined,
  flagKey: keyof SampleProcessingFlags
): { done: number; pending: number; badge?: string } {
  const total = sampleNames.length;
  if (total === 0) return { done: 0, pending: 0 };
  let done = 0;
  if (flagsMap) {
    for (const s of sampleNames) {
      if (flagsMap[s]?.[flagKey]) done++;
    }
  }
  const pending = Math.max(0, total - done);
  const badge =
    done > 0
      ? `${pending} pendiente(s) · ${done} ya procesada(s)`
      : `${total} muestra(s) lista(s)`;
  return { done, pending, badge };
}
