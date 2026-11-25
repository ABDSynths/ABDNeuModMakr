// ─────────────────────────────────────────────────────────
// Settings — render del modal y cableado de sus eventos
//
// El shell `SettingsModal` conserva estado, API pública y el panel IA; este
// módulo compone el markup (`renderSettingsShell`), delega la pestaña General
// y engancha los botones de cabecera, las pestañas y el montaje del panel
// unificado. El host expone solo lo que hace falta, sin acoplar la clase.
// ─────────────────────────────────────────────────────────

import type { LocalLlmClient } from '@abdsynths/shared/ai';
import type { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import { getAppLocale } from '../../../core/i18n';
import { toast } from '../../notify';
import { bindGeneralTabEvents, renderGeneralTab } from '../tabGeneral';
import { countActiveAiStages } from '../state';
import type {
  SettingsMainTab,
  SettingsModalContext,
  SettingsModalHandlers,
  SettingsModalState,
} from '../types';
import { sanitizeNeuModAiConfig } from './aiConfig.ts';
import { renderSettingsShell } from './shellHtml.ts';
import { mountUnifiedPanel } from './unifiedPanel.ts';

/** Lo que el render necesita del shell, sin exponer su clase. */
export interface SettingsRenderHost {
  readonly state: SettingsModalState;
  readonly handlers: SettingsModalHandlers;
  getLocalClient(): LocalLlmClient;
  getPanel(): UnifiedAiSettingsPanel | null;
  setPanel(panel: UnifiedAiSettingsPanel | null): void;
  close(): void;
}

function contextOf(host: SettingsRenderHost): SettingsModalContext {
  return {
    state: host.state,
    handlers: host.handlers,
    rerender: () => renderSettingsModal(host),
    close: () => host.close(),
  };
}

export function renderSettingsModal(host: SettingsRenderHost): void {
  const { state } = host;
  if (!state.backdropEl) return;
  host.getPanel()?.destroy();
  host.setPanel(null);

  const es = getAppLocale() === 'es';
  state.backdropEl.innerHTML = renderSettingsShell({
    es,
    activeMainTab: state.activeMainTab,
    aiEnabled: state.currentConfig.enabled,
    activeAiCount: countActiveAiStages(state),
    deviceStatus:
      state.webGpuStatus?.statusMessage ||
      (es ? 'Motor de procesamiento listo y en linea.' : 'Processing engine ready and online.'),
    bodyHtml:
      state.activeMainTab === 'general'
        ? renderGeneralTab(contextOf(host))
        : '<div id="nmm-unified-ai-mount"></div>',
  });

  bindSettingsEvents(host);
}

export function bindSettingsEvents(host: SettingsRenderHost): void {
  const { state, handlers } = host;
  const backdrop = state.backdropEl;
  if (!backdrop) return;

  backdrop.querySelector('#btn-close-settings-modal')?.addEventListener('click', () => host.close());
  backdrop.querySelector('#btn-cancel-settings-modal')?.addEventListener('click', () => host.close());

  backdrop.querySelector('#btn-apply-settings-modal')?.addEventListener('click', () => {
    handlers.onUpdateAiConfig(sanitizeNeuModAiConfig({ ...state.currentConfig }));
    host.close();
    toast('Settings saved and applied successfully', 'success');
  });

  backdrop.querySelectorAll<HTMLButtonElement>('.primary-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mainTab = btn.dataset.mainTab as SettingsMainTab;
      if (mainTab && mainTab !== state.activeMainTab) {
        state.activeMainTab = mainTab;
        renderSettingsModal(host);
      }
    });
  });

  if (state.activeMainTab === 'general') {
    bindGeneralTabEvents(contextOf(host));
    return;
  }

  const mount = backdrop.querySelector<HTMLElement>('#nmm-unified-ai-mount');
  if (mount) {
    mountUnifiedPanel({
      mount,
      state,
      handlers,
      localClient: host.getLocalClient(),
      onPanel: (panel) => host.setPanel(panel),
    });
  }
}
