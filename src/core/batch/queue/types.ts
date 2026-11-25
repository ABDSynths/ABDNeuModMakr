// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BatchQueue Contracts & Progress Calculation
// ─────────────────────────────────────────────────────────

import type { ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import type { Zone } from '../../types.ts';
import type { BatchConfig, BatchModelCandidate, BatchProgressState, BatchResultSummary } from '../types.ts';

export type BatchQueueEvent =
  | 'progress'
  | 'stage-start'
  | 'stage-complete'
  | 'job-start'
  | 'job-complete'
  | 'job-failed'
  | 'queue-complete'
  | 'queue-paused'
  | 'queue-resumed'
  | 'queue-cancelled';

export type BatchEventPayload =
  | BatchProgressState
  | BatchResultSummary
  | { stage: number; label?: string }
  | { job: BatchModelCandidate; index: number; error?: string };

export type BatchEventListener = (event: BatchQueueEvent, data?: BatchEventPayload) => void;

export interface StagedJobWorkspace {
  job: BatchModelCandidate;
  index: number;
  startTime: number;
  rawSamples: Map<string, ArrayBuffer>;
  zones: Zone[];
  midiPatternFile: { name: string; buffer: ArrayBuffer } | null;
}

export interface BatchQueueRuntimeHost {
  readonly jobs: BatchModelCandidate[];
  readonly masterZipEntries: ZipEntryInput[];
  readonly isCancelled: boolean;
  setStage(stageIndex: number, label: string): void;
  setCurrentIndex(index: number): void;
  emit(event: BatchQueueEvent, data?: BatchEventPayload): void;
  getProgressState(): BatchProgressState;
  waitIfPaused(): Promise<boolean>;
  flushStageVramIfEnabled(config: BatchConfig): Promise<void>;
}

export interface ProgressSnapshotParams {
  jobs: readonly BatchModelCandidate[];
  startTime: number;
  currentIndex: number;
  currentStageIndex: number;
  totalStages: number;
  currentStageLabel: string;
  isRunning: boolean;
  isPaused: boolean;
  isCancelled: boolean;
}

export function computeBatchProgressState(params: ProgressSnapshotParams): BatchProgressState {
  const { jobs, startTime, currentIndex } = params;
  const totalJobs = jobs.length;
  const completedJobs = jobs.filter((j) => j.status === 'completed').length;
  const failedJobs = jobs.filter((j) => j.status === 'failed').length;
  const skippedJobs = jobs.filter((j) => j.status === 'skipped').length;
  const elapsedMs = startTime > 0 ? Date.now() - startTime : 0;

  const currentJob = jobs[currentIndex];
  const sumPct = jobs.reduce((acc, j) => {
    if (j.status === 'completed' || j.status === 'failed' || j.status === 'skipped') return acc + 100;
    return acc + Math.max(0, Math.min(100, j.progressPct || 0));
  }, 0);
  const overallPct = totalJobs > 0 ? Math.round(sumPct / totalJobs) : 0;

  const remainingJobs = totalJobs - (completedJobs + failedJobs + skippedJobs);
  const avgDuration = completedJobs > 0 ? elapsedMs / completedJobs : 2500;
  const estimatedRemainingMs = remainingJobs > 0 ? remainingJobs * avgDuration : 0;

  let status: BatchProgressState['status'] = 'idle';
  if (params.isCancelled) status = 'cancelled';
  else if (params.isPaused) status = 'paused';
  else if (params.isRunning) status = 'running';
  else if (completedJobs + failedJobs + skippedJobs === totalJobs && totalJobs > 0) status = 'completed';

  return {
    status,
    totalJobs,
    completedJobs,
    failedJobs,
    skippedJobs,
    currentJobIndex: currentIndex,
    currentJobName: currentJob ? currentJob.name : '',
    currentJobPct: currentJob ? currentJob.progressPct : 0,
    overallPct,
    elapsedMs,
    estimatedRemainingMs,
    currentStageIndex: params.currentStageIndex,
    totalStages: params.totalStages,
    currentStageLabel: params.currentStageLabel,
  };
}
