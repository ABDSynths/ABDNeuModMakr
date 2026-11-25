// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/stemRun (Fase 42.5)
// Handler del boton "Run Separation" del dialogo de stems.
// ─────────────────────────────────────────────────────────

import { resolveAiActionDeclaration, separateStemsDspFallback } from '../../../core/ai/aiHonesty.ts';
import { bridgeClient } from '../../../core/bridge/BridgeClient.ts';
import type { ChopperContext } from '../types.ts';
import { confirmDialog, toast } from '../../notify.ts';

export function bindStemRun(ctx: ChopperContext, modal: HTMLElement, closeModal: () => void): void {
    const runBtn = modal.querySelector('#btn-stem-run') as HTMLButtonElement | null;
    const processingEl = modal.querySelector('#stem-processing-indicator') as HTMLElement | null;
    const resultsContainer = modal.querySelector('#stem-results-container') as HTMLElement | null;
    const listEl = modal.querySelector('#stem-buttons-list') as HTMLElement | null;

    runBtn?.addEventListener('click', async () => {
      const stems: string[] = [];
      if ((modal.querySelector('#chk-stem-vocals') as HTMLInputElement)?.checked) stems.push('vocals');
      if ((modal.querySelector('#chk-stem-drums') as HTMLInputElement)?.checked) stems.push('drums');
      if ((modal.querySelector('#chk-stem-bass') as HTMLInputElement)?.checked) stems.push('bass');
      if ((modal.querySelector('#chk-stem-instrumental') as HTMLInputElement)?.checked) stems.push('instrumental');

      if (stems.length === 0) {
        toast('Select at least one stem to separate.', 'warning');
        return;
      }

      if (!bridgeClient.isConnected()) {
        await bridgeClient.checkHealth();
      }
      const decl = resolveAiActionDeclaration('chopper-demucs-split', {
        isBridgeConnected: bridgeClient.isConnected(),
      });

      const renderStemRows = (stemMap: Record<string, ArrayBuffer>, usedLabel: string) => {
        if (resultsContainer && listEl) {
          resultsContainer.classList.remove('is-hidden');
          listEl.innerHTML = '';

          const stemEntries = Object.entries(stemMap);
          if (stemEntries.length === 0) {
            listEl.innerHTML = '<div class="nmm-recorder-takes-empty">No stems were returned.</div>';
          }

          for (const [name, buf] of stemEntries) {
            const row = document.createElement('div');
            row.className = 'nmm-recorder-take';

            const label = document.createElement('span');
            label.className = 'nmm-recorder-take-name';
            label.textContent = `${name} (${(buf.byteLength / 1024).toFixed(1)} KB)`;

            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'nmm-recorder-take-actions';

            const loadBtn = document.createElement('button');
            loadBtn.type = 'button';
            loadBtn.className = 'btn btn-xs btn-primary';
            loadBtn.textContent = 'Load into Slicer';
            loadBtn.addEventListener('click', () => {
              try {
                const decoded = ctx.state.context.media.decodeWav(buf);
                ctx.state.pcm = decoded.mono || decoded.channels[0];
                ctx.state.sampleRate = decoded.sampleRate;
                const baseName = (ctx.state.sourceFilename || 'audio').replace(/\.[^/.]+$/, '');
                ctx.state.sourceFilename = `${baseName}_${name}.wav`;
                ctx.state.context.onRegisterSampleBuffer?.(ctx.state.sourceFilename, buf);
                ctx.recomputeSlices(true);
                ctx.render();
                closeModal();
                toast(`Loaded "${name}" stem into Audio Chopper!`, 'success');
              } catch (e: unknown) {
                const errStr = e instanceof Error ? e.message : String(e);
                toast(`Failed to load stem: ${errStr}`, 'error');
              }
            });

            actionsDiv.appendChild(loadBtn);
            row.appendChild(label);
            row.appendChild(actionsDiv);
            listEl.appendChild(row);
          }
        }
        toast(usedLabel, 'success');
      };

      if (decl.requiresFallbackConsent) {
        const ok = await confirmDialog(decl.consentMessage, {
          title: decl.consentTitle,
          confirmLabel: decl.consentConfirmLabel,
          cancelLabel: 'Cancelar',
        });
        if (!ok) return;
        const fallbackStems = separateStemsDspFallback(
          ctx.state.pcm,
          ctx.state.sampleRate,
          stems,
          (samples, sr) => ctx.state.context.media.encodePcm16Wav(samples, sr)
        );
        renderStemRows(fallbackStems, `Stems separados con ${decl.fallbackEngine} (confirmado por el usuario).`);
        return;
      }

      if (runBtn) runBtn.disabled = true;
      if (processingEl) processingEl.classList.remove('is-hidden');

      try {
        const wavBuf = ctx.state.context.media.encodePcm16Wav(ctx.state.pcm, ctx.state.sampleRate);
        const res = await bridgeClient.separateStems(wavBuf, { stems });

        if (!res.success) {
          toast(`Demucs separation failed: ${res.error || 'Unknown error'}`, 'error');
          return;
        }

        renderStemRows(res.stems, 'Stem separation completed successfully via HTDemucs Bridge!');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        toast(`Stem separation error: ${msg}`, 'error');
      } finally {
        if (runBtn) runBtn.disabled = false;
        if (processingEl) processingEl.classList.add('is-hidden');
      }
    });
  }
