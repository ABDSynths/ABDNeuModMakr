// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 4 Coordinator (Master Wave, Normalize & Classify)
// ─────────────────────────────────────────────────────────

import { yieldToUI } from '../../asyncUtils.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { BatchConfig } from '../types.ts';
import {
  applyWorkspaceClassify,
  applyWorkspaceMasterWave,
  applyWorkspaceNormalize,
} from './stage4Ops.ts';
import type { BatchQueueRuntimeHost, StagedJobWorkspace } from './types.ts';

export async function runStage4MasterAndClassify(
  host: BatchQueueRuntimeHost,
  activeWorkspaces: StagedJobWorkspace[],
  config: BatchConfig,
  checklist: PipelineChecklistSelection
): Promise<boolean> {
  const aiCfg = config.aiConfig;
  const runMasterWave = Boolean(checklist.steps.upsampleMasterWave);
  const runBweStage = Boolean(
    runMasterWave && aiCfg?.enabled && aiCfg.masterWave === 'ai' && bridgeClient.isConnected()
  );
  const runNormalize = checklist.steps.normalize !== false;
  const runClassifier = checklist.steps.acousticClassifier !== false && config.autoAcousticClassification;
  const runAiClassifier = Boolean(runClassifier && aiCfg?.enabled && aiCfg.classifier === 'ai');

  const label4 =
    runBweStage || runAiClassifier
      ? 'Stage 4/5: Super-Resolución (AudioSR), Normalización y Clasificación Neuronal en Lote'
      : 'Stage 4/5: Acondicionamiento Master Wave / Normalización y Clasificación en Lote';
  host.setStage(4, label4);
  host.emit('stage-start', { stage: 4, label: label4 });

  for (const ws of activeWorkspaces) {
    if (ws.job.status === 'failed') continue;
    if (!(await host.waitIfPaused())) return false;
    host.setCurrentIndex(ws.index);
    const isDrumJob =
      config.keyMappingMode === 'drum' ||
      ws.job.sourceType === 'auto-slicer' ||
      (config.ingestionMode === 'slicer' && config.slicerProfile === 'drums');

    if (runMasterWave) {
      await applyWorkspaceMasterWave(ws, runBweStage, isDrumJob);
    }
    if (runNormalize) {
      applyWorkspaceNormalize(ws, isDrumJob, checklist);
    }
    if (runClassifier) {
      await applyWorkspaceClassify(ws, runAiClassifier);
    }

    ws.job.progressPct = 65;
    host.emit('progress', host.getProgressState());
    await yieldToUI(5);
  }

  if (runBweStage) {
    await host.flushStageVramIfEnabled(config);
  }
  host.emit('stage-complete', { stage: 4 });
  return true;
}
