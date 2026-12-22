import { bindChopperKeyboard } from '../chopper/a11yKeyboard.ts';
import { extractManifestFromWavBytes } from '../../core/autoSampler/MidiAutoSampleSession.ts';
import type { ChopperContext } from '../chopper/types.ts';
import { createModalFocusTrap } from '../modalFocusTrap.ts';
import { toast } from '../notify.ts';
import { _handleRx2Buffer } from './chopperRx2BufferOps.ts';
export function open(ctx: ChopperContext, pcm: Float32Array, sampleRate: number, sourceFilename: string = '', sliceFrames?: number[]): void {
    // Recarga permitida: si el modal ya está abierto, se sustituye el audio
    // y se repinta (antes se ignoraba en silencio y solo salía el toast).
    if (ctx.state.backdropEl) {
      ctx.state.context.onStopAudition?.();
    }
    setWorkingAudio(ctx, pcm);
    ctx.state.sampleRate = Math.max(1, sampleRate);
    ctx.state.sourceFilename = sourceFilename;
    ctx.state.zoomFactor = 1.0;
    ctx.state.viewCenterNorm = 0.5;
    ctx.state.selectedSliceId = null;
    ctx.state.activeBoundaryIndex = 1;
    ctx.state.manualSilenceRanges = [];
    ctx.state.manualCutsPolicy = 'prompt';

    if (sliceFrames && sliceFrames.length > 1) {
      ctx.state.manualCutFrames = new Set(sliceFrames.filter((f) => f > 0 && f < ctx.state.pcm.length));
      ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromBoundaries(
        ctx.state.pcm,
        ctx.state.sampleRate,
        sliceFrames,
        ctx.state.options
      );
      ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
    } else {
      ctx.state.manualCutFrames.clear();
      if (ctx.state.pcm.length > 0) {
        ctx.recomputeSlices(false);
      } else {
        ctx.state.currentResult = null;
      }
    }

    ctx.render();

    bindChopperKeyboard(ctx);

    if (!ctx.state.focusTrap && ctx.state.backdropEl) {
      ctx.state.focusTrap = createModalFocusTrap(ctx.state.backdropEl, {
        initialFocusSelector: '#btn-chopper-close',
        onEscape: () => {
          if (ctx.state.activeContextMenuEl) {
            ctx.closeContextMenu();
          } else if (ctx.state.backdropEl) {
            ctx.close();
          }
        },
      });
      ctx.state.focusTrap.activate();
    }
  }


export function openWithAudioBuffer(ctx: ChopperContext, arrayBuf: ArrayBuffer, filename: string, sliceFrames?: number[]): void {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.rx2') || lower.endsWith('.rex') || lower.endsWith('.rcy')) {
      void _handleRx2Buffer(ctx, arrayBuf, filename, sliceFrames);
      return;
    }
    const isAif = lower.endsWith('.aif') || lower.endsWith('.aiff');
    const decoded = isAif ? ctx.state.context.media.decodeAiff(arrayBuf) : ctx.state.context.media.decodeWav(arrayBuf);
    let mono: Float32Array;
    if (decoded.channels.length === 1) {
      mono = decoded.channels[0];
    } else {
      mono = new Float32Array(decoded.channels[0].length);
      for (let i = 0; i < mono.length; i++) {
        mono[i] = (decoded.channels[0][i] + decoded.channels[1][i]) * 0.5;
      }
    }

    // Fase 37.6: Check if WAV contains an embedded MidiAutoSampleManifest (`atem` chunk)
    if (!isAif && (!sliceFrames || sliceFrames.length === 0)) {
      const autoManifest = extractManifestFromWavBytes(arrayBuf);
      if (autoManifest && autoManifest.events.length > 0) {
        open(ctx, mono, decoded.sampleRate, filename);
        ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromMidiManifest(mono, decoded.sampleRate, autoManifest);
        const boundaries = ctx.state.context.slicer.extractBoundaryFrames(ctx.state.currentResult, mono.length);
        ctx.state.manualCutFrames = new Set(boundaries.filter((f) => f > 0 && f < mono.length));
        ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
        ctx.render();
        toast(
          `Cargadas ${ctx.state.currentResult.slices.length} notas/velocidades desde el manifiesto MIDI de AutoSampler (${filename})`,
          'success'
        );
        return;
      }
    }

    open(ctx, mono, decoded.sampleRate, filename, sliceFrames);
  }


export function setWorkingAudio(ctx: ChopperContext, pcm: Float32Array): void {
    ctx.state.sourcePcm = pcm;
    ctx.state.pcm = applyNormalize(ctx, pcm);
  }


export function applyNormalize(ctx: ChopperContext, pcm: Float32Array): Float32Array {
    if (!ctx.state.normalizeEnabled || pcm.length === 0) return pcm;
    return ctx.state.context.slicer.normalizePeakPcm(pcm).pcm;
  }


