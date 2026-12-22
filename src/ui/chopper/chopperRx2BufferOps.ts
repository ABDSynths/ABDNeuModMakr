import { bridgeClient } from '../../core/bridge/BridgeClient.ts';
import type { ChopperContext } from '../chopper/types.ts';
import { toast } from '../notify.ts';
import { open } from './chopperOpenOps.ts';
import { showRx2PairingAssistantModal } from './chopperRx2PairingOps.ts';
export async function _handleRx2Buffer(ctx: ChopperContext, arrayBuf: ArrayBuffer, filename: string, providedSliceFrames?: number[]): Promise<void> {
    const parsed = ctx.state.context.media.parseSliceFileCapped(arrayBuf, filename, ctx.state.sampleRate);
    const sliceFrames =
      providedSliceFrames && providedSliceFrames.length > 0
        ? providedSliceFrames
        : (parsed?.sliceFrames ?? []);

    // 1. Direct in-browser client-side TypeScript decompression (100% offline, Vercel-ready)
    if (ctx.state.context.media.isRx2Buffer(arrayBuf)) {
      try {
        const decompressed = ctx.state.context.media.decompressRx2AudioCapped(arrayBuf, filename);
        const wavName = filename.replace(/\.(rx2|rex|rcy)$/i, '.wav');
        ctx.state.context.onRegisterSampleBuffer?.(wavName, decompressed.wavBuffer);

        let mono: Float32Array;
        if (decompressed.channels.length === 1) {
          mono = decompressed.channels[0];
        } else {
          mono = new Float32Array(decompressed.channels[0].length);
          for (let i = 0; i < mono.length; i++) {
            mono[i] = (decompressed.channels[0][i] + decompressed.channels[1][i]) * 0.5;
          }
        }

        const effectiveSlices = sliceFrames.length > 0 ? sliceFrames : decompressed.sliceFrames;
        open(ctx, mono, decompressed.sampleRate, wavName, effectiveSlices);
        toast(
          `Decompressed ${effectiveSlices.length} slices from ${filename} (${decompressed.channels.length === 2 ? 'Stereo' : 'Mono'}, ${decompressed.sampleRate} Hz) in browser`,
          'success'
        );
        return;
      } catch (tsErr) {
        console.warn('In-browser DWOP decompression failed, attempting Bridge fallback:', tsErr);
      }
    }

    // 2. Fallback to Companion Bridge if local daemon is running
    if (bridgeClient.isConnected()) {
      try {
        toast('Decompressing REX2 audio via Companion Bridge...', 'info');
        const { wavBuffer, info } = await bridgeClient.decodeRx2Audio(arrayBuf, filename);
        const wavName = filename.replace(/\.(rx2|rex|rcy)$/i, '.wav');
        ctx.state.context.onRegisterSampleBuffer?.(wavName, wavBuffer);

        const decoded = ctx.state.context.media.decodeWav(wavBuffer);
        let mono: Float32Array;
        if (decoded.channels.length === 1) {
          mono = decoded.channels[0];
        } else {
          mono = new Float32Array(decoded.channels[0].length);
          for (let i = 0; i < mono.length; i++) {
            mono[i] = (decoded.channels[0][i] + decoded.channels[1][i]) * 0.5;
          }
        }

        open(ctx, mono, decoded.sampleRate, wavName, sliceFrames);
        toast(
          `Decompressed ${sliceFrames.length} slices from ${filename} (${info.channels === 2 ? 'Stereo' : 'Mono'}, ${info.sample_rate} Hz) via Bridge`,
          'success'
        );
        return;
      } catch (err) {
        console.warn('Companion Bridge REX2 decode failed, falling back to pairing dialog:', err);
      }
    }

    // 3. Fallback to pairing assistant dialog
    showRx2PairingAssistantModal(ctx, filename, sliceFrames, arrayBuf, parsed?.sampleRate);
  }


