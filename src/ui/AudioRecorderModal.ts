// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 34/37 · Studio Audio Recorder & MIDI AutoSampler
//
// Fachada de la ventana de grabación. El estado, el ciclo de vida y el objeto
// `RecorderContext` que consumen los módulos de `./recorder/` viven en
// `./recorder/modal/` desde la Oleada 2N; aquí solo queda la API pública.
// ─────────────────────────────────────────────────────────

import type { MidiAutoSampleManifest } from '@abdsynths/shared/contracts/recordingSession';
import type { FinalizedTake } from '@abdsynths/shared/dsp/take/recordingEngine.ts';
import type { NoiseProfile } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import type { AutoSamplerConfig, AutoSamplerProcessedOutput } from '../core/autoSampler/MidiAutoSampleSession.ts';
import { onAppLocaleChange } from '../core/i18n.ts';
import { createRecorderContext } from './recorder/modal/context.ts';
import { closeRecorder, openRecorder } from './recorder/modal/lifecycle.ts';
import { createRecorderState } from './recorder/modal/state.ts';
import { applyTrimSilenceToTake } from './recorder/takeOps.ts';
import type {
  AudioRecorderContext,
  RecorderContext,
  RecorderOperatingMode,
  RecorderState,
  SessionTake,
} from './recorder/types.ts';

export type { AudioRecorderContext, SessionTake, RecorderOperatingMode, LiveWaveWindowSec } from './recorder/types.ts';

export class AudioRecorderModal {
  private readonly state: RecorderState;
  private readonly ctx: RecorderContext;

  constructor(context: AudioRecorderContext = {}) {
    this.state = createRecorderState(context);
    this.ctx = createRecorderContext(this.state);
    onAppLocaleChange(() => {
      if (this.state.backdropEl) {
        this.ctx.render();
      }
    });
  }

  public isOpen(): boolean {
    return this.state.backdropEl !== null;
  }

  public getTakes(): ReadonlyArray<SessionTake> {
    return this.state.takes;
  }

  public getSelectedTake(): SessionTake | null {
    return this.ctx.getSelectedTake();
  }

  public getOperatingMode(): RecorderOperatingMode {
    return this.state.operatingMode;
  }

  public setOperatingMode(mode: RecorderOperatingMode): void {
    this.state.operatingMode = mode;
    if (this.state.backdropEl) {
      this.ctx.render();
    }
  }

  public getAutoSamplerConfig(): Readonly<AutoSamplerConfig> {
    return this.state.autoSamplerConfig;
  }

  /** Permite inyectar un take sintético o importado (útil para tests y flujo directo). */
  public addExternalTake(
    take: FinalizedTake,
    customName?: string,
    manifest?: MidiAutoSampleManifest
  ): SessionTake {
    return this.ctx.finishTake(take, customName, manifest);
  }

  public open(initialMode?: RecorderOperatingMode): void {
    openRecorder(this.ctx, initialMode);
  }

  public async close(): Promise<void> {
    return closeRecorder(this.ctx);
  }

  public async applyAiEnhanceToTake(takeId?: string): Promise<boolean> {
    return this.ctx.applyAiEnhanceToTake(takeId);
  }

  public applyAlgorithmicDenoiseToTake(takeId?: string): boolean {
    return this.ctx.applyAlgorithmicDenoiseToTake(takeId);
  }

  public applyDspDenoiseToTake(takeId?: string): boolean {
    return this.ctx.applyDspDenoiseToTake(takeId);
  }

  public applyNormalizeAndDcBlockToTake(mode: 'peak' | 'rms' = 'peak', takeId?: string): boolean {
    return this.ctx.applyNormalizeAndDcBlockToTake(mode, takeId);
  }

  public applyTrimSilenceToTake(takeId?: string): boolean {
    return applyTrimSilenceToTake(this.ctx, takeId);
  }

  public captureNoisePrintFromSelection(takeId?: string): NoiseProfile | null {
    return this.ctx.captureNoisePrintFromSelection(takeId);
  }

  public finishTake(
    rawTake: FinalizedTake,
    customName?: string,
    explicitManifest?: MidiAutoSampleManifest
  ): SessionTake {
    return this.ctx.finishTake(rawTake, customName, explicitManifest);
  }

  public runAutoSamplerPostProcessOnTake(st: SessionTake): AutoSamplerProcessedOutput | null {
    return this.ctx.runAutoSamplerPostProcessOnTake(st);
  }

  public async runAutoSamplerSweep(options?: {
    resumeTakeId?: string;
    specificCellIndex?: number;
  }): Promise<SessionTake | null> {
    return this.ctx.runAutoSamplerSweep(options);
  }

  public undoTakeEdit(takeId?: string): boolean {
    return this.ctx.undoTakeEdit(takeId);
  }
}
