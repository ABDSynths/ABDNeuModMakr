import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type {
  AiAssistanceConfig,
  KeyMappingMode,
  PipelineChecklistSelection,
  SampleProcessingFlags,
} from '../../types.ts';
import { runPhase1NormalizePass } from './phase1NormalizePass.ts';
import { runPhase1PerSamplePass } from './phase1PerSamplePass.ts';

/**
 * Executes the selected Phase 1 pre-DSP conditioning steps on a map of sample buffers
 * in canonical order (Trim Silence -> De-Esser -> Denoise -> Upsample 96kHz -> Normalize),
 * updating `sampleProcessingFlags` per sample and skipping already-marked samples when requested.
 */
export async function executeCanonicalPhase1SampleConditioning(params: {
  samples: Map<string, ArrayBuffer>;
  checklist: PipelineChecklistSelection;
  keyMappingMode: KeyMappingMode;
  sampleFlags: Record<string, SampleProcessingFlags>;
  aiConfig?: AiAssistanceConfig | null;
  onSampleEnhanced?: (sampleName: string, enhancedWav: ArrayBuffer) => void;
}): Promise<void> {
  const { samples, checklist, keyMappingMode, sampleFlags, aiConfig, onSampleEnhanced } = params;
  const skipDone = checklist.skipAlreadyProcessedSamples !== false;
  const isDrum = keyMappingMode === 'drum';
  const nowIso = new Date().toISOString();
  const bridgeOnline = bridgeClient.isConnected();

  const ensureFlags = (name: string): SampleProcessingFlags => {
    if (!sampleFlags[name]) {
      sampleFlags[name] = {};
    }
    return sampleFlags[name];
  };

  await runPhase1PerSamplePass({
    samples,
    checklist,
    isDrum,
    skipDone,
    nowIso,
    bridgeOnline,
    aiConfig,
    ensureFlags,
    onSampleEnhanced,
  });

  runPhase1NormalizePass({
    samples,
    checklist,
    isDrum,
    skipDone,
    nowIso,
    ensureFlags,
    onSampleEnhanced,
  });
}
