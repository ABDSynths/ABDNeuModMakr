// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/whisperAlign (Fase 42.5)
// ─────────────────────────────────────────────────────────

import { resolveAiActionDeclaration } from '../../../core/ai/aiHonesty.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import type { ChopperContext } from '../types.ts';
import { confirmDialog, toast } from '../../notify.ts';

export async function runWhisperVocalAlignment(ctx: ChopperContext): Promise<void> {
    if (ctx.state.pcm.length === 0) {
      toast('Please load or drop an audio file before aligning vocal phonemes.', 'warning');
      return;
    }

    if (!bridgeClient.isConnected()) {
      await bridgeClient.checkHealth();
    }
    const decl = resolveAiActionDeclaration('chopper-whisper-align', {
      isBridgeConnected: bridgeClient.isConnected(),
    });
    if (decl.requiresFallbackConsent) {
      const ok = await confirmDialog(decl.consentMessage, {
        title: decl.consentTitle,
        confirmLabel: decl.consentConfirmLabel,
        cancelLabel: 'Cancelar',
      });
      if (!ok) return;
      ctx.state.options.mode = 'vocals';
      ctx.state.manualSilenceRanges = [];
      ctx.state.manualCutFrames.clear();
      ctx.recomputeSlices(true);
      ctx.render();
      toast(`Aplicada ${decl.fallbackEngine} (confirmado por el usuario).`, 'success');
      return;
    }

    const btn = ctx.state.backdropEl?.querySelector('#btn-chopper-whisper-align') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;

    toast('Analyzing vocal phonemes with Whisper-tiny...', 'info');

    try {
      const wavBuf = ctx.state.context.media.encodePcm16Wav(ctx.state.pcm, ctx.state.sampleRate);
      const res = await bridgeClient.alignPhonemes(wavBuf);

      if (!res.success || !res.words || res.words.length === 0) {
        toast(`Whisper alignment: ${res.error || 'No distinct vocal phonemes or words detected in audio.'}`, 'warning');
        return;
      }

      ctx.state.options.mode = 'vocals';
      ctx.state.manualSilenceRanges = [];
      ctx.state.manualCutsPolicy = 'prompt';

      ctx.state.currentResult = ctx.state.context.slicer.buildSlicesFromPhoneticWords(
        ctx.state.pcm,
        ctx.state.sampleRate,
        res.words,
        ctx.state.options
      );

      ctx.state.manualCutFrames = new Set(
        ctx.state.currentResult.slices
          .map((s) => s.startFrame)
          .filter((f) => f > 0 && f < ctx.state.pcm.length)
      );

      ctx.state.selectedSliceId = ctx.state.currentResult.slices[0]?.id ?? null;
      ctx.state.activeBoundaryIndex = 1;

      ctx.render();
      toast(
        `Aligned ${res.words.length} vocal segments via Whisper-tiny (${((res.durationSec ?? 0) * 1000).toFixed(0)}ms total)!`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(`Whisper alignment error: ${msg}`, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }
