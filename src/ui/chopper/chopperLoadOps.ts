import type { ChopperContext } from '../chopper/types.ts';
import { toast } from '../notify.ts';
import { _handleRx2Buffer } from './chopperRx2BufferOps.ts';
import { setWorkingAudio } from './chopperOpenOps.ts';
export async function loadAudioFile(ctx: ChopperContext, file: File): Promise<void> {
    try {
      const arrayBuf = await file.arrayBuffer();

      // Check if it's a ReCycle file (.rx2, .rex, .rcy)
      if (/\.(rx2|rex|rcy)$/i.test(file.name)) {
        await _handleRx2Buffer(ctx, arrayBuf, file.name);
        return;
      }

      // Check if it's a slice marker or CUE/SFZ file (.sfz, .cue, .txt)
      const isSliceFileExt = /\.(sfz|cue|txt)$/i.test(file.name);
      if (isSliceFileExt) {
        const parsed = ctx.state.context.media.parseSliceFileCapped(arrayBuf, file.name, ctx.state.sampleRate);
        if (parsed && parsed.sliceFrames.length > 0) {
          if (parsed.pcm && parsed.pcm.length > 0) {
            ctx.state.pcm = parsed.pcm;
            ctx.state.sampleRate = parsed.sampleRate || 44100;
          } else if (ctx.state.pcm.length === 0) {
            // Generate synthetic acoustic preview buffer corresponding to slice boundaries
            const maxFrame = Math.max(...parsed.sliceFrames);
            const totalLen = Math.max(maxFrame + 22050, Math.round((parsed.sampleRate || 44100) * 2));
            const synthPcm = new Float32Array(totalLen);
            for (const f of parsed.sliceFrames) {
              if (f < synthPcm.length) {
                synthPcm[f] = 0.8;
                if (f + 1 < synthPcm.length) synthPcm[f + 1] = -0.5;
                if (f + 2 < synthPcm.length) synthPcm[f + 2] = 0.2;
              }
            }
            ctx.state.pcm = synthPcm;
            ctx.state.sampleRate = parsed.sampleRate || 44100;
          }
          if (ctx.state.pcm.length > 0) {
            ctx.state.sourceFilename = file.name;
            ctx.state.manualCutFrames = new Set(parsed.sliceFrames.filter((f) => f > 0 && f < ctx.state.pcm.length));
            ctx.state.manualSilenceRanges = [];
            ctx.state.manualCutsPolicy = 'prompt';
            ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromBoundaries(
              ctx.state.pcm,
              ctx.state.sampleRate,
              parsed.sliceFrames,
              ctx.state.options
            );
            ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
            ctx.state.activeBoundaryIndex = 1;
            ctx.render();
            toast(
              `Imported ${parsed.sliceFrames.length} slices from ${parsed.formatLabel} (${file.name})`,
              'success'
            );
            return;
          }
        }
      }

      // Universal Audio Decode (WAV, AIFF/AIFC, FLAC, CAF, MP3, OGG, M4A/AAC, Opus)
      const wavBuf = await ctx.state.context.media.transcodeAnyAudioToWavBuffer(arrayBuf, file.name);
      const decWav = ctx.state.context.media.decodeWav(wavBuf);
      ctx.state.pcm = decWav.mono;
      ctx.state.sampleRate = decWav.sampleRate;
      ctx.state.sourceFilename = file.name;
      ctx.state.zoomFactor = 1.0;
      ctx.state.viewCenterNorm = 0.5;
      ctx.state.selectedSliceId = null;
      ctx.state.activeBoundaryIndex = 1;

      ctx.state.context.onRegisterSampleBuffer?.(file.name, wavBuf);

      // Check if standard WAV / AIFF contains embedded slice cues
      const embedded = ctx.state.context.media.parseSliceFileCapped(arrayBuf, file.name, ctx.state.sampleRate);
      if (embedded && embedded.sliceFrames.length > 1) {
        ctx.state.manualCutFrames = new Set(embedded.sliceFrames.filter((f) => f > 0 && f < ctx.state.pcm.length));
        ctx.state.manualSilenceRanges = [];
        ctx.state.manualCutsPolicy = 'prompt';
        ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromBoundaries(
          ctx.state.pcm,
          ctx.state.sampleRate,
          embedded.sliceFrames,
          ctx.state.options
        );
        ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
        toast(
          `Loaded "${file.name}" with ${embedded.sliceFrames.length} embedded ${embedded.formatLabel} slices!`,
          'success'
        );
      } else {
        ctx.state.manualCutFrames.clear();
        ctx.state.manualSilenceRanges = [];
        ctx.state.manualCutsPolicy = 'prompt';
        ctx.recomputeSlices(false);
        toast(
          `Loaded "${file.name}" into Audio Chopper (${(ctx.state.pcm.length / ctx.state.sampleRate).toFixed(2)}s, ${ctx.state.sampleRate} Hz)`,
          'success'
        );
      }

      ctx.render();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Failed to decode audio file: ${msg}`, 'error');
    }
  }


export async function importSliceMarkersFile(ctx: ChopperContext, file: File): Promise<void> {
    if (ctx.state.pcm.length === 0) {
      toast('Please load an audio file first before importing a slice marker track.', 'warning');
      return;
    }
    try {
      const arrayBuf = await file.arrayBuffer();
      const parsed = ctx.state.context.media.parseSliceFileCapped(arrayBuf, file.name, ctx.state.sampleRate);
      if (!parsed || parsed.sliceFrames.length === 0) {
        toast(`Could not find valid slice markers in "${file.name}".`, 'error');
        return;
      }

      ctx.state.manualCutFrames = new Set(parsed.sliceFrames.filter((f) => f > 0 && f < ctx.state.pcm.length));
      ctx.state.manualSilenceRanges = [];
      ctx.state.manualCutsPolicy = 'prompt';
      ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromBoundaries(
        ctx.state.pcm,
        ctx.state.sampleRate,
        parsed.sliceFrames,
        ctx.state.options
      );
      ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
      ctx.state.activeBoundaryIndex = 1;
      ctx.render();
      toast(
        `Applied ${parsed.sliceFrames.length} slices from ${parsed.formatLabel} (${file.name})!`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Failed to parse slice file: ${msg}`, 'error');
    }
  }


export function loadTestDemoBeat(ctx: ChopperContext): void {
    const sr = 44100;
    const pcm = new Float32Array(sr * 2);
    for (let i = 0; i < pcm.length; i++) {
      const t = i / sr;
      if (t < 0.3) pcm[i] += Math.sin(2 * Math.PI * (120 - t * 250) * t) * Math.exp(-t * 15);
      if (t >= 0.5 && t < 0.8) {
        const st = t - 0.5;
        pcm[i] += (Math.random() * 2 - 1) * Math.exp(-st * 20) * 0.6;
      }
      const hatT = t % 0.5;
      if (hatT < 0.05) {
        pcm[i] += (Math.random() * 2 - 1) * Math.exp(-hatT * 60) * 0.25;
      }
    }
    setWorkingAudio(ctx, pcm);
    ctx.state.sampleRate = sr;
    ctx.state.sourceFilename = 'DemoBreak.wav';
    ctx.state.zoomFactor = 1.0;
    ctx.state.viewCenterNorm = 0.5;
    ctx.state.selectedSliceId = null;
    ctx.state.activeBoundaryIndex = 1;
    ctx.state.manualCutFrames.clear();
    ctx.state.manualSilenceRanges = [];
    ctx.state.manualCutsPolicy = 'prompt';
    ctx.recomputeSlices(false);
    ctx.render();
    toast('Loaded 2-second synthesized test beat for slicer auditioning.', 'info');
  }


