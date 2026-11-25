// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 1 (Ingest/Slice) & Stage 2 (Stem Separation)
// ─────────────────────────────────────────────────────────

import { yieldToUI } from '../../asyncUtils.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { BatchConfig } from '../types.ts';
import { prepareJobInputWorkspace } from './jobIngest.ts';
import type { BatchQueueRuntimeHost, StagedJobWorkspace } from './types.ts';

export async function runStage1Ingest(
  host: BatchQueueRuntimeHost,
  config: BatchConfig
): Promise<StagedJobWorkspace[] | null> {
  const activeWorkspaces: StagedJobWorkspace[] = [];
  const label1 = 'Stage 1/5: Ingesta, Decodificación y Mapeo / AutoSlicer (Lote completo)';
  host.setStage(1, label1);
  host.emit('stage-start', { stage: 1, label: label1 });

  for (let i = 0; i < host.jobs.length; i++) {
    if (!(await host.waitIfPaused())) return null;
    const job = host.jobs[i];
    if (job.status === 'completed' || job.status === 'skipped') continue;

    host.setCurrentIndex(i);
    job.status = 'processing';
    job.progressPct = 5;
    host.emit('job-start', { job, index: i });
    host.emit('progress', host.getProgressState());

    try {
      const ws = await prepareJobInputWorkspace(job, config, true, i);
      job.progressPct = 20;
      activeWorkspaces.push(ws);
    } catch (err) {
      job.status = 'failed';
      job.progressPct = 0;
      job.error = err instanceof Error ? err.message : String(err);
      job.durationMs = 0;
      host.emit('job-failed', { job, index: i, error: job.error });
    }
    await yieldToUI(5);
    host.emit('progress', host.getProgressState());
  }

  host.emit('stage-complete', { stage: 1 });
  return activeWorkspaces;
}

export async function runStage2Separation(
  host: BatchQueueRuntimeHost,
  activeWorkspaces: StagedJobWorkspace[],
  config: BatchConfig,
  checklist: PipelineChecklistSelection
): Promise<boolean> {
  const aiCfg = config.aiConfig;
  const sepEnabled = checklist.steps.sourceSeparation !== false;
  const runSepStage = Boolean(
    sepEnabled && aiCfg?.enabled && aiCfg.separation === 'ai' && bridgeClient.isConnected()
  );
  const label2 = !sepEnabled
    ? 'Stage 2/5: Separación de Stems omitida por checklist'
    : runSepStage
      ? 'Stage 2/5: Separación de Stems IA (HTDemucs v4 en memoria para todo el lote)'
      : 'Stage 2/5: Preparación de Aislamiento Acústico (Determinista)';
  host.setStage(2, label2);
  host.emit('stage-start', { stage: 2, label: label2 });

  for (const ws of activeWorkspaces) {
    if (ws.job.status === 'failed') continue;
    if (!(await host.waitIfPaused())) return false;
    host.setCurrentIndex(ws.index);
    if (runSepStage) {
      for (const [sName, buf] of ws.rawSamples.entries()) {
        if (sName.endsWith('.mid')) continue;
        try {
          const sepRes = await bridgeClient.separateStems(buf, { stems: ['instrumental'], filename: sName });
          if (sepRes.stems?.instrumental) {
            ws.rawSamples.set(sName, sepRes.stems.instrumental);
          }
        } catch {
          // keep original sample on failure
        }
      }
    }
    ws.job.progressPct = 35;
    host.emit('progress', host.getProgressState());
    await yieldToUI(5);
  }

  if (runSepStage) {
    await host.flushStageVramIfEnabled(config);
  }
  host.emit('stage-complete', { stage: 2 });
  return true;
}
