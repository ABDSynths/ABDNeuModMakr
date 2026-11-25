// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 12: Batch Queue Execution Engine
// ─────────────────────────────────────────────────────────

import { createZipArchive, type ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import { delay } from '../asyncUtils.ts';
import {
  flushStageVramIfEnabled,
  runStageGroupedPipeline,
} from './queue/groupedPipeline.ts';
import { runPerJobPipeline } from './queue/stage5Finish.ts';
import {
  computeBatchProgressState,
  type BatchEventListener,
  type BatchEventPayload,
  type BatchQueueEvent,
  type BatchQueueRuntimeHost,
} from './queue/types.ts';
import type {
  BatchConfig,
  BatchModelCandidate,
  BatchProgressState,
  BatchResultSummary,
} from './types.ts';

export type { BatchQueueEvent, BatchEventPayload, BatchEventListener };

export class BatchQueue {
  private jobs: BatchModelCandidate[] = [];
  private listeners: Set<BatchEventListener> = new Set();
  private isRunning = false;
  private isPaused = false;
  private isCancelled = false;
  private currentIndex = 0;
  private currentStageIndex = 1;
  private totalStages = 5;
  private currentStageLabel = '';
  private startTime = 0;
  private masterZipEntries: ZipEntryInput[] = [];

  constructor(initialJobs: BatchModelCandidate[] = []) {
    this.jobs = [...initialJobs];
  }

  public getJobs(): BatchModelCandidate[] {
    return this.jobs;
  }

  public setJobs(jobs: BatchModelCandidate[]): void {
    if (this.isRunning) {
      throw new Error('Cannot replace jobs while queue is running.');
    }
    this.jobs = [...jobs];
    this.currentIndex = 0;
  }

  public addJobs(newJobs: BatchModelCandidate[]): void {
    this.jobs.push(...newJobs);
  }

  public clear(): void {
    if (this.isRunning) {
      throw new Error('Cannot clear queue while running.');
    }
    this.jobs = [];
    this.currentIndex = 0;
    this.masterZipEntries = [];
  }

  public on(listener: BatchEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: BatchQueueEvent, data?: BatchEventPayload): void {
    for (const listener of this.listeners) {
      try {
        listener(event, data);
      } catch {
        // Ignore listener error
      }
    }
  }

  public getProgressState(): BatchProgressState {
    return computeBatchProgressState({
      jobs: this.jobs,
      startTime: this.startTime,
      currentIndex: this.currentIndex,
      currentStageIndex: this.currentStageIndex,
      totalStages: this.totalStages,
      currentStageLabel: this.currentStageLabel,
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      isCancelled: this.isCancelled,
    });
  }

  public pause(): void {
    if (this.isRunning && !this.isPaused) {
      this.isPaused = true;
      this.emit('queue-paused', this.getProgressState());
    }
  }

  public resume(): void {
    if (this.isRunning && this.isPaused) {
      this.isPaused = false;
      this.emit('queue-resumed', this.getProgressState());
    }
  }

  public cancel(): void {
    if (this.isRunning) {
      this.isCancelled = true;
      this.isPaused = false;
      this.emit('queue-cancelled', this.getProgressState());
    }
  }

  public async start(config: BatchConfig): Promise<BatchResultSummary> {
    if (this.isRunning) {
      throw new Error('Batch queue is already running.');
    }
    if (this.jobs.length === 0) {
      return { total: 0, succeeded: 0, failed: 0, skipped: 0, totalDurationMs: 0, jobs: [] };
    }

    this.isRunning = true;
    this.isPaused = false;
    this.isCancelled = false;
    this.startTime = Date.now();
    this.masterZipEntries = [];

    const host = this.createRuntimeHost();
    if (config.executionOrder === 'per-job') {
      this.totalStages = 1;
      await runPerJobPipeline(host, config);
    } else {
      this.totalStages = 5;
      await runStageGroupedPipeline(host, config);
    }

    this.isRunning = false;

    let masterZipBytes: Uint8Array | undefined;
    if (config.destination === 'zip-master' && this.masterZipEntries.length > 0) {
      masterZipBytes = createZipArchive(this.masterZipEntries);
    }

    const summary: BatchResultSummary = {
      total: this.jobs.length,
      succeeded: this.jobs.filter((j) => j.status === 'completed').length,
      failed: this.jobs.filter((j) => j.status === 'failed').length,
      skipped: this.jobs.filter((j) => j.status === 'skipped').length,
      totalDurationMs: Date.now() - this.startTime,
      jobs: [...this.jobs],
      masterZipBytes,
    };

    this.emit('queue-complete', summary);
    return summary;
  }

  private async waitIfPaused(): Promise<boolean> {
    while (this.isPaused && !this.isCancelled) {
      await delay(100);
    }
    if (this.isCancelled) {
      for (const j of this.jobs) {
        if (j.status === 'pending' || j.status === 'processing') j.status = 'skipped';
      }
      return false;
    }
    return true;
  }

  private createRuntimeHost(): BatchQueueRuntimeHost {
    const self = this;
    return {
      get jobs() { return self.jobs; },
      get masterZipEntries() { return self.masterZipEntries; },
      get isCancelled() { return self.isCancelled; },
      setStage(idx, label) { self.currentStageIndex = idx; self.currentStageLabel = label; },
      setCurrentIndex(idx) { self.currentIndex = idx; },
      emit: (ev, data) => self.emit(ev, data),
      getProgressState: () => self.getProgressState(),
      waitIfPaused: () => self.waitIfPaused(),
      flushStageVramIfEnabled: (cfg) => flushStageVramIfEnabled(cfg),
    };
  }
}
