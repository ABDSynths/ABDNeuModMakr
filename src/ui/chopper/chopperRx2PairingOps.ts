import { bridgeClient } from '../../core/bridge/BridgeClient.ts';
import type { ChopperContext } from '../chopper/types.ts';
import { escHtml } from '../escape.ts';
import { ICONS } from '../icons.ts';
import { toast } from '../notify.ts';
import { closeConfirmModal, suspendFocusTrap } from './chopperSessionOps.ts';
import { createModalFocusTrap } from '../modalFocusTrap.ts';
import { open, openWithAudioBuffer } from './chopperOpenOps.ts';
import { _handleRx2Buffer } from './chopperRx2BufferOps.ts';
export function showRx2PairingAssistantModal(ctx: ChopperContext, rx2Filename: string, sliceFrames: number[], rx2Buffer?: ArrayBuffer, detectedSampleRate: number = 44100): void {
    closeConfirmModal(ctx);

    const modal = document.createElement('div');
    modal.className = 'nmm-modal-backdrop nmm-confirm-backdrop';
    modal.id = 'rx2-pairing-modal';
    modal.innerHTML = `
      <div class="nmm-modal-window nmm-confirm-window">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.wave}</span>
            <h2>REX2 Audio Pairing Assistant</h2>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-rx2-pairing-close" aria-label="Close">${ICONS.close}</button>
        </header>

        <div class="nmm-modal-body nmm-audio-modal-body">
          <div class="nmm-audio-controls-card">
            <strong>Proprietary DWOP Audio Compression Detected</strong>
            <p class="nmm-audio-table-hint">
              File <code>${escHtml(rx2Filename)}</code> contains <strong>${sliceFrames.length} slice markers</strong>, but its audio uses Reason Studios' DWOP compression format which cannot be decompressed in standard browsers without the Companion Bridge.
            </p>
          </div>

          <div class="nmm-audio-controls-card">
            <strong>Option 1: Pair with Equivalent WAV / AIFF (Recommended)</strong>
            <p class="nmm-audio-table-hint">
              Select the uncompressed audio file exported alongside this loop. All ${sliceFrames.length} slice boundaries will be mapped precisely onto it.
            </p>
            <input type="file" id="inp-rx2-companion-wav" accept=".wav,.aif,.aiff,.flac" class="is-hidden-file" />
            <button type="button" class="btn btn-primary" id="btn-rx2-browse-wav">
              ${ICONS.folder} Select Companion Audio File...
            </button>
          </div>

          <div class="nmm-audio-controls-card">
            <strong>Option 2: Native Companion Bridge Decompression</strong>
            <p class="nmm-audio-table-hint">
              Start the local Python Companion Bridge (<code>python bridge/server.py</code> on port 7860). When active, REX2 files decompress automatically in the background.
            </p>
            <button type="button" class="btn btn-outline" id="btn-rx2-retry-bridge">
              ${ICONS.refresh} Check Bridge Connection &amp; Retry
            </button>
          </div>

          <div class="nmm-audio-controls-card">
            <strong>Option 3: Inspect Slices with Synthetic Impulse Preview</strong>
            <p class="nmm-audio-table-hint">
              Generate synthetic transient impulses at slice boundaries to inspect, edit, or export slice points without audio.
            </p>
            <button type="button" class="btn btn-outline" id="btn-rx2-use-synthetic">
              Open Slices in Synthetic Mode
            </button>
          </div>
        </div>

        <footer class="nmm-modal-footer">
          <div class="footer-left">
            <button type="button" class="btn btn-ghost" id="btn-rx2-pairing-cancel">Cancel</button>
          </div>
          <div class="footer-right"></div>
        </footer>
      </div>
    `;

    document.body.appendChild(modal);
    ctx.state.activeConfirmModalEl = modal;

    // Diálogo anidado fuera del backdrop: trampa propia + padre en pausa.
    // Todos los cierres pasan por closeConfirmModal(), que reanuda al padre.
    suspendFocusTrap(ctx);
    ctx.state.nestedTrap = createModalFocusTrap(modal, {
      initialFocusSelector: '#btn-rx2-browse-wav',
      onEscape: () => closeConfirmModal(ctx),
    });
    ctx.state.nestedTrap.activate();

    modal.querySelector('#btn-rx2-pairing-close')?.addEventListener('click', () => {
      closeConfirmModal(ctx);
    });
    modal.querySelector('#btn-rx2-pairing-cancel')?.addEventListener('click', () => {
      closeConfirmModal(ctx);
    });

    const fileInp = modal.querySelector('#inp-rx2-companion-wav') as HTMLInputElement | null;
    modal.querySelector('#btn-rx2-browse-wav')?.addEventListener('click', () => {
      fileInp?.click();
    });

    fileInp?.addEventListener('change', async () => {
      const companionFile = fileInp.files?.[0];
      if (!companionFile) return;
      try {
        const cBuf = await companionFile.arrayBuffer();
        closeConfirmModal(ctx);
        openWithAudioBuffer(ctx, cBuf, companionFile.name, sliceFrames);
        toast(`Paired "${rx2Filename}" slices with audio "${companionFile.name}"!`, 'success');
      } catch (err) {
        toast(`Failed to load companion audio: ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
    });

    modal.querySelector('#btn-rx2-retry-bridge')?.addEventListener('click', async () => {
      if (rx2Buffer) {
        await bridgeClient.checkHealth();
        if (bridgeClient.isConnected()) {
          closeConfirmModal(ctx);
          await _handleRx2Buffer(ctx, rx2Buffer, rx2Filename, sliceFrames);
        } else {
          toast('Companion Bridge is still offline at http://127.0.0.1:7860.', 'warning');
        }
      } else {
        toast('No REX2 buffer stored to retry. Please reload the file.', 'warning');
      }
    });

    modal.querySelector('#btn-rx2-use-synthetic')?.addEventListener('click', () => {
      closeConfirmModal(ctx);
      const sr = detectedSampleRate || 44100;
      const maxFrame = sliceFrames.length > 0 ? Math.max(...sliceFrames) : sr;
      const totalLen = Math.max(maxFrame + 22050, Math.round(sr * 2));
      const synthPcm = new Float32Array(totalLen);
      for (const f of sliceFrames) {
        if (f < synthPcm.length) {
          synthPcm[f] = 0.8;
          if (f + 1 < synthPcm.length) synthPcm[f + 1] = -0.5;
          if (f + 2 < synthPcm.length) synthPcm[f + 2] = 0.2;
        }
      }
      open(ctx, synthPcm, sr, rx2Filename, sliceFrames);
      toast(`Loaded ${sliceFrames.length} REX2 slice markers with synthetic impulse waveform.`, 'info');
    });
  }

