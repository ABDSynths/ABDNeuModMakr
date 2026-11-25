// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 5 (Artwork + Export) & Per-Job Pipeline Runner
// ─────────────────────────────────────────────────────────

import { yieldToUI } from '../../asyncUtils.ts';
import { generatePipelineModelArtwork } from '../../dsp/PipelineConditioningSteps.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { BatchConfig } from '../types.ts';
import { compileAndExportStagedJob } from './compileJob.ts';
import { prepareJobInputWorkspace } from './jobIngest.ts';
import type { BatchQueueRuntimeHost, StagedJobWorkspace } from './types.ts';

export async function runStage5CompileAndExport(
  host: BatchQueueRuntimeHost,
  activeWorkspaces: StagedJobWorkspace[],
  config: BatchConfig,
  checklist: PipelineChecklistSelection
): Promise<boolean> {
  const aiCfg = config.aiConfig;
  const runCoverArt = Boolean(checklist.steps.generateCoverArtwork);
  const label5 = runCoverArt
    ? 'Stage 5/5: Carátulas 512×512 en Lote, Síntesis Espectral (.scape/.sphere + Resinator 2) y Time Capsule'
    : 'Stage 5/5: Síntesis Espectral STFT (.scape/.sphere + Resinator 2) y Empaquetado Time Capsule';
  host.setStage(5, label5);
  host.emit('stage-start', { stage: 5, label: label5 });

  if (runCoverArt) {
    for (const ws of activeWorkspaces) {
      if (ws.job.status === 'failed') continue;
      if (!(await host.waitIfPaused())) return false;
      host.setCurrentIndex(ws.index);
      try {
        ws.job.coverArtwork = await generatePipelineModelArtwork({
          modelName: ws.job.name,
          expandedName: ws.job.name,
          parameterSet: ws.job.suggestedParameterSet || 0,
          category: ws.job.detectedCategory,
          sampleNames: Array.from(ws.rawSamples.keys()),
          aiConfig: config.aiConfig,
        });
      } catch {
        // non-fatal
      }
    }
    if (aiCfg?.enabled && aiCfg.coverArtwork === 'local-ai') {
      await host.flushStageVramIfEnabled(config);
    }
  }

  for (const ws of activeWorkspaces) {
    if (ws.job.status === 'failed') continue;
    if (!(await host.waitIfPaused())) return false;
    host.setCurrentIndex(ws.index);
    const { job, rawSamples, zones, midiPatternFile } = ws;

    try {
      await compileAndExportStagedJob(host, job, zones, rawSamples, midiPatternFile, config);
      job.status = 'completed';
      job.progressPct = 100;
      job.durationMs = Date.now() - ws.startTime;
      rawSamples.clear();
      host.emit('job-complete', { job, index: ws.index });
    } catch (err) {
      job.status = 'failed';
      job.progressPct = 0;
      job.error = err instanceof Error ? err.message : String(err);
      job.durationMs = Date.now() - ws.startTime;
      rawSamples.clear();
      host.emit('job-failed', { job, index: ws.index, error: job.error });
    }

    await yieldToUI(10);
    host.emit('progress', host.getProgressState());
  }

  await host.flushStageVramIfEnabled(config);
  host.emit('stage-complete', { stage: 5 });
  return true;
}

export async function runPerJobPipeline(
  host: BatchQueueRuntimeHost,
  config: BatchConfig
): Promise<void> {
  host.setStage(1, 'Secuencial por Modelo (Todas las etapas por modelo)');

  for (let i = 0; i < host.jobs.length; i++) {
    if (!(await host.waitIfPaused())) break;

    host.setCurrentIndex(i);
    const job = host.jobs[i];
    if (job.status === 'completed' || job.status === 'skipped') {
      continue;
    }

    const jobStart = Date.now();
    job.status = 'processing';
    job.progressPct = 5;
    host.emit('job-start', { job, index: i });
    host.emit('progress', host.getProgressState());

    try {
      const ws = await prepareJobInputWorkspace(job, config, false, i);
      job.progressPct = 25;
      host.emit('progress', host.getProgressState());
      await compileAndExportStagedJob(host, job, ws.zones, ws.rawSamples, ws.midiPatternFile, config);
      await host.flushStageVramIfEnabled(config);
      job.status = 'completed';
      job.progressPct = 100;
      job.durationMs = Date.now() - jobStart;
      host.emit('job-complete', { job, index: i });
    } catch (err) {
      job.status = 'failed';
      job.progressPct = 0;
      job.error = err instanceof Error ? err.message : String(err);
      job.durationMs = Date.now() - jobStart;
      host.emit('job-failed', { job, index: i, error: job.error });
    }

    await yieldToUI(10);
    host.emit('progress', host.getProgressState());
  }
}
