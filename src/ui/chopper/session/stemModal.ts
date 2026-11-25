// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/stemModal (Fase 42.5)
// Shell del dialogo de separacion de stems; la ejecucion vive en stemRun.ts.
// ─────────────────────────────────────────────────────────

import type { ChopperContext } from '../types.ts';
import { ICONS } from '../../icons.ts';
import { createModalFocusTrap } from '../../modalFocusTrap.ts';
import { toast } from '../../notify.ts';
import { resumeFocusTrap, suspendFocusTrap } from './confirmModal.ts';
import { bindStemRun } from './stemRun.ts';

export function showStemSeparationModal(ctx: ChopperContext): void {
    if (ctx.state.pcm.length === 0) {
      toast('Please load an audio file first before separating stems.', 'warning');
      return;
    }

    const modal = document.createElement('div');
    modal.className = 'nmm-modal-backdrop nmm-stem-split-backdrop';
    modal.innerHTML = `
      <div class="nmm-modal-window nmm-confirm-window">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.wave}</span>
            <h2>Demucs AI Stem Separation</h2>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-stem-close" aria-label="Close">${ICONS.close}</button>
        </header>
        <div class="nmm-modal-body nmm-audio-modal-body">
          <p>
            Isolate vocal lines or instrument stems using Demucs neural stem separation (or high-fidelity Mid/Side DSP fallback) before slicing.
          </p>
          <div class="nmm-audio-controls-card">
            <div class="nmm-audio-table-title">Stems to Separate:</div>
            <div class="nmm-audio-params-grid">
              <label class="batch-check">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-stem-vocals" checked />
                <span>Vocals (Acapella)</span>
              </label>
              <label class="batch-check">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-stem-drums" checked />
                <span>Drums (Percussion)</span>
              </label>
              <label class="batch-check">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-stem-bass" checked />
                <span>Bass (Low-End)</span>
              </label>
              <label class="batch-check">
                <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-stem-instrumental" checked />
                <span>Instrumental (Other)</span>
              </label>
            </div>
          </div>
          <div id="stem-results-container" class="nmm-audio-table-panel is-hidden">
            <div class="nmm-audio-table-title">Separated Audio Stems:</div>
            <div id="stem-buttons-list" class="nmm-recorder-takes"></div>
          </div>
          <div id="stem-processing-indicator" class="nmm-audio-table-hint is-hidden">
            <span>Running Demucs stem separation via Companion Bridge...</span>
          </div>
        </div>
        <footer class="nmm-modal-footer">
          <div class="footer-left">
            <button type="button" class="btn btn-ghost" id="btn-stem-cancel">Close</button>
          </div>
          <div class="footer-right">
            <button type="button" class="btn btn-primary" id="btn-stem-run">${ICONS.sparkle} Run Separation</button>
          </div>
        </footer>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      if (ctx.state.nestedTrap) {
        ctx.state.nestedTrap.deactivate();
        ctx.state.nestedTrap = null;
      }
      modal.remove();
      resumeFocusTrap(ctx);
    };

    // Diálogo anidado fuera del backdrop: trampa propia + padre en pausa.
    suspendFocusTrap(ctx);
    ctx.state.nestedTrap = createModalFocusTrap(modal, {
      initialFocusSelector: '#btn-stem-run',
      onEscape: () => closeModal(),
    });
    ctx.state.nestedTrap.activate();

    modal.querySelector('#btn-stem-close')?.addEventListener('click', closeModal);
    modal.querySelector('#btn-stem-cancel')?.addEventListener('click', closeModal);

    bindStemRun(ctx, modal, closeModal);
  }
