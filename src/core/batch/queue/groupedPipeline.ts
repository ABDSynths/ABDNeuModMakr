// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Stage-Grouped Batch Pipeline & VRAM Flushing
// ─────────────────────────────────────────────────────────

import { bridgeClient } from '../../bridge/BridgeClient.ts';
import { createDefaultPipelineChecklistSelection } from '../../dsp/PipelineConditioningSteps.ts';
import type { BatchConfig } from '../types.ts';
import { runStage3Denoise } from './stage3Denoise.ts';
import { runStage4MasterAndClassify } from './stage4MasterClassify.ts';
import { runStage5CompileAndExport } from './stage5Finish.ts';
import { runStage1Ingest, runStage2Separation } from './stages1To2.ts';
import type { BatchQueueRuntimeHost } from './types.ts';

export async function flushStageVramIfEnabled(config: BatchConfig): Promise<void> {
  if (config.stagePipelineVramSafety !== false && bridgeClient.isConnected()) {
    try {
      await bridgeClient.clearMemoryCache();
    } catch {
      // non-blocking
    }
  }
}

export async function runStageGroupedPipeline(
  host: BatchQueueRuntimeHost,
  config: BatchConfig
): Promise<void> {
  const activeWorkspaces = await runStage1Ingest(host, config);
  if (!activeWorkspaces) return;

  const checklist =
    config.checklistSelection ??
    createDefaultPipelineChecklistSelection({
      workingMode: 'extended',
      keyMappingMode: config.keyMappingMode ?? 'chromatic',
      hasLegacyClassicOnlySources: false,
      dspAlgorithm: config.dspAlgorithm,
      aiConfig: config.aiConfig,
    });

  if (!(await runStage2Separation(host, activeWorkspaces, config, checklist))) return;
  if (!(await runStage3Denoise(host, activeWorkspaces, config, checklist))) return;
  if (!(await runStage4MasterAndClassify(host, activeWorkspaces, config, checklist))) return;
  await runStage5CompileAndExport(host, activeWorkspaces, config, checklist);
}
