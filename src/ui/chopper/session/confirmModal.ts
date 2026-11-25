// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/confirmModal (Fase 42.5)
// Trampa de foco compartida y dialogo anidado de cortes manuales.
// ─────────────────────────────────────────────────────────

import { isEs } from '../../../core/i18n.ts';
import type { ChopperContext } from '../types.ts';
import { ICONS } from '../../icons.ts';
import { createModalFocusTrap } from '../../modalFocusTrap.ts';

export function suspendFocusTrap(ctx: ChopperContext): void {
    ctx.state.focusTrap?.deactivate();
  }

export function resumeFocusTrap(ctx: ChopperContext): void {
    if (ctx.state.backdropEl && ctx.state.focusTrap) {
      ctx.state.focusTrap.activate();
    }
  }

export function closeConfirmModal(ctx: ChopperContext, resumeParent: boolean = true): void {
    if (ctx.state.nestedTrap) {
      ctx.state.nestedTrap.deactivate();
      ctx.state.nestedTrap = null;
    }
    if (ctx.state.activeConfirmModalEl) {
      ctx.state.activeConfirmModalEl.remove();
      ctx.state.activeConfirmModalEl = null;
    }
    if (resumeParent) {
      resumeFocusTrap(ctx);
    }
  }

export function showManualCutsConfirmationModal(ctx: ChopperContext, descriptionHtml: string, onKeep: () => void, onDiscard: () => void, onCancel: () => void): void {
    closeConfirmModal(ctx);
    const es = isEs();

    const modal = document.createElement('div');
    modal.className = 'nmm-modal-backdrop nmm-confirm-backdrop';
    modal.innerHTML = `
      <div class="nmm-modal-window nmm-confirm-window">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.scissors}</span>
            <h2>${es ? 'Cortes Manuales Detectados' : 'Manual Slice Edits Detected'}</h2>
          </div>
          <button type="button" class="nmm-modal-close" id="btn-confirm-close" aria-label="${es ? 'Cerrar' : 'Close'}">${ICONS.close}</button>
        </header>
        <div class="nmm-modal-body nmm-audio-modal-body">
          <p>
            ${descriptionHtml}
          </p>
          <div class="nmm-audio-controls-card">
            <span class="badge-manual-cuts">${es ? 'Personalizaciones manuales:' : 'Manual Customizations:'}</span>
            <ul>
              <li><strong>${ctx.state.manualCutFrames.size}</strong> ${es ? 'marcador(es) de corte manual(es)' : 'manual slice cut marker(s)'}</li>
              ${ctx.state.manualSilenceRanges.length > 0 ? `<li><strong>${ctx.state.manualSilenceRanges.length}</strong> ${es ? 'intervalo(s) de silencio manual(es)' : 'manual silence interval(s)'}</li>` : ''}
            </ul>
          </div>
          <p class="nmm-audio-table-hint">
            ${es ? '¿Cómo quieres gestionar tus cortes manuales?' : 'How would you like to handle your manual cuts?'}
          </p>
          <label class="batch-check nmm-audio-table-hint">
            <input type="checkbox" class="articulation-checkbox switch--sm" id="chk-remember-policy" />
            <span>${es ? 'Recordar elección para próximos cambios en esta sesión' : 'Remember choice for subsequent changes in this session'}</span>
          </label>
        </div>
        <footer class="nmm-modal-footer">
          <div class="footer-left">
            <button type="button" class="btn btn-ghost" id="btn-cuts-cancel">${es ? 'Cancelar' : 'Cancel'}</button>
          </div>
          <div class="footer-right">
            <button type="button" class="btn btn-danger-solid" id="btn-cuts-discard">${es ? 'Descartar Cortes (Auto)' : 'Discard Cuts (Auto)'}</button>
            <button type="button" class="btn btn-primary" id="btn-cuts-keep">${es ? 'Conservar Cortes Manuales' : 'Keep Manual Cuts'}</button>
          </div>
        </footer>
      </div>
    `;

    document.body.appendChild(modal);
    ctx.state.activeConfirmModalEl = modal;

    // El diálogo anidado vive fuera del backdrop: trampa propia + padre en pausa.
    suspendFocusTrap(ctx);
    ctx.state.nestedTrap = createModalFocusTrap(modal, {
      initialFocusSelector: '#btn-cuts-keep',
      onEscape: () => {
        closeConfirmModal(ctx);
        onCancel();
      },
    });
    ctx.state.nestedTrap.activate();

    const rememberCheck = modal.querySelector('#chk-remember-policy') as HTMLInputElement | null;

    modal.querySelector('#btn-confirm-close')?.addEventListener('click', () => {
      closeConfirmModal(ctx);
      onCancel();
    });
    modal.querySelector('#btn-cuts-cancel')?.addEventListener('click', () => {
      closeConfirmModal(ctx);
      onCancel();
    });
    modal.querySelector('#btn-cuts-discard')?.addEventListener('click', () => {
      const remember = rememberCheck?.checked;
      if (remember) ctx.state.manualCutsPolicy = 'discard';
      closeConfirmModal(ctx);
      onDiscard();
    });
    modal.querySelector('#btn-cuts-keep')?.addEventListener('click', () => {
      const remember = rememberCheck?.checked;
      if (remember) ctx.state.manualCutsPolicy = 'keep';
      closeConfirmModal(ctx);
      onKeep();
    });
  }
