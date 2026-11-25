// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 18: Audio Chopper & Multi-Layer Auto-Slicer Modal
//
// High-precision interactive waveform slicer with draggable slice markers,
// zero-crossing snapping, seam magnifier inspection (±256 samples),
// real-time zoom cut dragging for micro-adjustments, right-click context menu,
// manual silence marking, ReCycle (.rx2, .rex, .rcy) & CUE/SFZ slice file import,
// vocal & phrase mode, General MIDI Drum mapping, chromatic keybed distribution,
// and draggable Standard MIDI File (.mid) export for DAWs.
//
// Oleada 2J: estado en ./chopper/modal/state.ts y operaciones por dominio en
// ./chopper/modal/. Este fichero queda como shell del ciclo de vida.
// ─────────────────────────────────────────────────────────

import { onAppLocaleChange } from '../core/i18n.ts';
import {
  importSliceMarkersFile,
  loadAudioFile,
  loadTestDemoBeat,
  open,
  openWithAudioBuffer,
  showRx2PairingAssistantModal,
} from './chopper/chopperFileOps.ts';
import { createChopperContext } from './chopper/modal/context.ts';
import { closeChopper } from './chopper/modal/lifecycle.ts';
import { createChopperState } from './chopper/modal/state.ts';
import type { AudioChopperContext, ChopperContext, ChopperState } from './chopper/types.ts';

export class AudioChopperModal {
  private readonly state: ChopperState;
  private readonly ctx: ChopperContext;

  constructor(context: AudioChopperContext) {
    this.state = createChopperState(context);
    this.ctx = createChopperContext(this.state);
    onAppLocaleChange(() => {
      if (this.state.backdropEl) {
        this.ctx.render();
      }
    });
  }

  public close(): void {
    closeChopper(this.ctx);
  }

  public open(pcm: Float32Array, sampleRate: number, sourceFilename: string = '', sliceFrames?: number[]): void {
    return open(this.ctx, pcm, sampleRate, sourceFilename, sliceFrames);
  }

  public openWithAudioBuffer(arrayBuf: ArrayBuffer, filename: string, sliceFrames?: number[]): void {
    return openWithAudioBuffer(this.ctx, arrayBuf, filename, sliceFrames);
  }

  public async loadAudioFile(file: File): Promise<void> {
    return loadAudioFile(this.ctx, file);
  }

  public async importSliceMarkersFile(file: File): Promise<void> {
    return importSliceMarkersFile(this.ctx, file);
  }

  public loadTestDemoBeat(): void {
    return loadTestDemoBeat(this.ctx);
  }

  public showRx2PairingAssistantModal(rx2Filename: string, sliceFrames: number[], rx2Buffer?: ArrayBuffer, detectedSampleRate: number = 44100): void {
    return showRx2PairingAssistantModal(this.ctx, rx2Filename, sliceFrames, rx2Buffer, detectedSampleRate);
  }
}
