// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Settings & AI Processing Modal (shell)
// Mounts the shared UnifiedAiSettingsPanel from @abdsynths/shared inside the
// IA tab; General tab lives in ./settings/tabGeneral.ts. Las piezas del modal
// (markup, descriptores, presets, ciclo de vida y render/eventos) viven en
// ./settings/modal/.
// ─────────────────────────────────────────────────────────

import type { AiAssistanceConfig } from '../core/types';
import { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import { LocalLlmClient } from '@abdsynths/shared/ai';
import { createSettingsModalState } from './settings/types';
import type {
  SettingsModalHandlers,
  SettingsModalState,
  SettingsModalTab,
} from './settings/types';
import { onAppLocaleChange } from '../core/i18n';
import {
  closeSettingsModal,
  openSettingsModal,
  type SettingsLifecycleHost,
} from './settings/modal/lifecycle.ts';
import { renderSettingsModal, type SettingsRenderHost } from './settings/modal/render.ts';
export type {
  AiSubTab,
  SettingsMainTab,
  SettingsModalHandlers,
  SettingsModalTab,
} from './settings/types';

export class SettingsModal {
  private readonly state: SettingsModalState = createSettingsModalState();
  private handlers: SettingsModalHandlers;
  private readonly localLlmClient = new LocalLlmClient();
  private unifiedPanel: UnifiedAiSettingsPanel | null = null;

  public get currentTab(): SettingsModalTab {
    return this.state.activeMainTab === 'general' ? 'general' : this.state.activeAiSubTab;
  }

  constructor(handlers: SettingsModalHandlers) {
    this.handlers = handlers;
    onAppLocaleChange(() => {
      if (this.state.backdropEl && !this.state.backdropEl.classList.contains('is-hidden')) {
        this.render();
      }
    });
  }

  public async open(tab: SettingsModalTab = 'general', config?: AiAssistanceConfig): Promise<void> {
    await openSettingsModal(this.lifecycleHost(), tab, config);
  }

  public close(): void {
    closeSettingsModal(this.lifecycleHost());
  }

  private render(): void {
    renderSettingsModal(this.renderHost());
  }

  /** Lo que el ciclo de vida necesita del shell; el panel IA sigue siendo suyo. */
  private lifecycleHost(): SettingsLifecycleHost {
    return {
      state: this.state,
      render: () => this.render(),
      close: () => this.close(),
      getPanel: () => this.unifiedPanel,
      setPanel: (panel) => {
        this.unifiedPanel = panel;
      },
    };
  }

  /** Lo que el render/eventos necesitan del shell (estado y panel por referencia). */
  private renderHost(): SettingsRenderHost {
    return {
      state: this.state,
      handlers: this.handlers,
      getLocalClient: () => this.localLlmClient,
      getPanel: () => this.unifiedPanel,
      setPanel: (panel) => {
        this.unifiedPanel = panel;
      },
      close: () => this.close(),
    };
  }
}
