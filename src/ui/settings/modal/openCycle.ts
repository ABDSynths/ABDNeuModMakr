// ─────────────────────────────────────────────────────────
// SettingsModal — ciclo de apertura
// Backdrop unico, trampa de foco, init del motor GPU y
// suscripcion al bridge: el shell solo orquesta.
// ─────────────────────────────────────────────────────────

import type { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import { bridgeClient } from '../../../core/bridge/BridgeClient';
import { webNeuralEngine } from '../../../core/ai/WebNeuralEngine';
import { createModalFocusTrap } from '../../modalFocusTrap';
import { updateBridgeBadge, updateHardwareBadge } from '../badges';
import type { SettingsModalState } from '../types';
import { buildCompanionBridgeConfig } from './companionBridge.ts';
import { readStorageEstimate } from './storageEstimate.ts';

const BACKDROP_CLASS = 'nmm-modal-backdrop settings-modal-backdrop is-hidden';

/** Backdrop unico del modal: se crea la primera vez y se reutiliza en cada apertura. */
function ensureBackdrop(state: SettingsModalState): void {
  if (state.backdropEl) return;
  const backdrop = document.createElement('div');
  backdrop.className = BACKDROP_CLASS;
  document.body.appendChild(backdrop);
  state.backdropEl = backdrop;
}

/** La trampa se crea una vez por backdrop y se reactiva en cada apertura. */
function activateFocusTrap(state: SettingsModalState, onEscape: () => void): void {
  const { backdropEl } = state;
  if (!backdropEl) return;
  let trap = state.focusTrap;
  if (!trap) {
    trap = createModalFocusTrap(backdropEl, {
      onEscape,
      initialFocusSelector: '#btn-close-settings-modal',
    });
    state.focusTrap = trap;
  }
  trap.activate();
}

/**
 * Prepara el modal antes de renderizar: estado GPU inmediato (sin esperar al
 * init), backdrop oculto en el DOM y la estimacion que consume la pestana General.
 */
export async function prepareBackdrop(state: SettingsModalState): Promise<void> {
  state.webGpuStatus = webNeuralEngine.getDeviceStatus();
  ensureBackdrop(state);
  state.storageEstimate = await readStorageEstimate();
}

/** Muestra el backdrop ya renderizado y atrapa el foco dentro del modal. */
export function revealBackdrop(state: SettingsModalState, onEscape: () => void): void {
  state.backdropEl?.classList.remove('is-hidden');
  activateFocusTrap(state, onEscape);
}

/** Refresco de GPU en segundo plano; no bloquea la apertura. */
export function refreshHardware(state: SettingsModalState): void {
  void webNeuralEngine.init().then((status) => {
    state.webGpuStatus = status;
    updateHardwareBadge(state);
  });
}

/**
 * Suscripcion viva mientras el modal esta abierto. El panel unificado se
 * resuelve por getter porque se destruye y recrea en cada render.
 */
export function subscribeBridge(
  state: SettingsModalState,
  panel: () => UnifiedAiSettingsPanel | null
): void {
  state.unsubscribeBridge = bridgeClient.subscribe(() => {
    updateBridgeBadge(state);
    const current = panel();
    if (!current) return;
    current.updateCompanionBridge(buildCompanionBridgeConfig());
    void current.refreshModelStore();
  });
  void bridgeClient.checkHealth();
}
