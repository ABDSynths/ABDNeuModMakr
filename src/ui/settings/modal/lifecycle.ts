// ─────────────────────────────────────────────────────────
// Settings — ciclo de vida del modal (apertura y cierre)
//
// El shell `SettingsModal` conserva la API pública (`open`/`close`/`currentTab`)
// y delega aquí la orquestación: preparación del backdrop, re-render, hardware,
// suscripción al bridge y limpieza de trampa de foco, timers y panel IA.
// ─────────────────────────────────────────────────────────

import type { AiAssistanceConfig } from '../../../core/types';
import type { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import type { SettingsModalState, SettingsModalTab } from '../types';
import { sanitizeNeuModAiConfig } from './aiConfig.ts';
import { prepareBackdrop, refreshHardware, revealBackdrop, subscribeBridge } from './openCycle.ts';

/** Lo que el ciclo de vida necesita del shell, sin exponer su clase. */
export interface SettingsLifecycleHost {
  readonly state: SettingsModalState;
  getPanel(): UnifiedAiSettingsPanel | null;
  setPanel(panel: UnifiedAiSettingsPanel | null): void;
  render(): void;
  close(): void;
}

export async function openSettingsModal(
  host: SettingsLifecycleHost,
  tab: SettingsModalTab = 'general',
  config?: AiAssistanceConfig
): Promise<void> {
  const { state } = host;
  if (config) {
    state.currentConfig = sanitizeNeuModAiConfig({ ...config });
  }
  state.activeMainTab = tab === 'general' ? 'general' : 'ai';
  if (tab === 'web' || tab === 'cloud' || tab === 'bridge' || tab === 'copilot') {
    state.activeAiSubTab = tab;
  }
  await prepareBackdrop(state);
  host.render();
  revealBackdrop(state, () => host.close());
  refreshHardware(state);
  subscribeBridge(state, () => host.getPanel());
}

export function closeSettingsModal(host: SettingsLifecycleHost): void {
  const { state } = host;
  host.getPanel()?.destroy();
  host.setPanel(null);
  if (state.focusTrap) {
    state.focusTrap.deactivate();
  }
  if (state.unsubscribeBridge) {
    state.unsubscribeBridge();
    state.unsubscribeBridge = null;
  }
  if (state.downloadPollTimer) {
    clearInterval(state.downloadPollTimer);
    state.downloadPollTimer = null;
  }
  state.backdropEl?.classList.add('is-hidden');
}
