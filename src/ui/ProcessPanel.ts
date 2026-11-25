// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Process Panel Component
// Global Model Configuration (Summary HUD & Collapsible Icon Rail)
// Fachada: estado y ciclo de vida; las vistas y el cableado viven en ./process/.
// ─────────────────────────────────────────────────────────

import type { ParameterSetInfo, ProcessConfig, Zone } from '../core/types';
import { onAppLocaleChange } from '../core/i18n';
import { safeStorageGet, safeStorageSet } from '../core/storage/safeStorage';
import { STORAGE_KEY_PANEL_COLLAPSED } from './process/constants';
import { bindExpandedEvents } from './process/expandedEvents';
import { renderExpanded } from './process/expandedView';
import { bindRailEvents } from './process/railEvents';
import { renderRail } from './process/railView';
import { resolveSufficientDataStatus } from './process/status';
import type {
  ProcessPanelHandlers,
  ProcessPanelState,
  ProcessValidationState,
  SufficientDataStatus,
} from './process/types';
import { buildViewData } from './process/viewData';

export type { ProcessPanelHandlers, ProcessValidationState } from './process/types';

export class ProcessPanel {
  private container: HTMLElement;
  private parameterSets: ParameterSetInfo[];
  private handlers: ProcessPanelHandlers;
  private currentConfig: ProcessConfig;
  private coverageErrors: string[] = [];
  private zones: Zone[] = [];
  private isConvertingCover: boolean = false;
  private isCollapsed: boolean = false;

  constructor(
    container: HTMLElement,
    initialConfig: ProcessConfig,
    parameterSets: ParameterSetInfo[],
    handlers: ProcessPanelHandlers,
    initialValidation?: ProcessValidationState
  ) {
    this.container = container;
    this.parameterSets = parameterSets;
    this.handlers = handlers;
    this.currentConfig = { ...initialConfig };
    if (initialValidation) {
      this.coverageErrors = initialValidation.errors;
      this.zones = initialValidation.zones;
    }
    this.isCollapsed = safeStorageGet(STORAGE_KEY_PANEL_COLLAPSED) === 'true';
    onAppLocaleChange(() => {
      this.render();
    });
    this.render();
  }

  public getIsCollapsed(): boolean {
    return this.isCollapsed;
  }

  public toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
    safeStorageSet(STORAGE_KEY_PANEL_COLLAPSED, String(this.isCollapsed));
    this.handlers.onToggleCollapse?.(this.isCollapsed);
    this.render();
  }

  public setCoverConverting(converting: boolean, _fileName?: string): void {
    this.isConvertingCover = converting;
    this.render();
  }

  public setConfig(config: ProcessConfig, validation?: ProcessValidationState): void {
    this.currentConfig = { ...config };
    if (validation) {
      this.coverageErrors = validation.errors;
      this.zones = validation.zones;
    }
    this.render();
  }

  public setValidation(errors: string[], zones: Zone[]): void {
    this.coverageErrors = errors;
    this.zones = zones;
    this.syncCtaButton();
  }

  public getSufficientDataStatus(): SufficientDataStatus {
    return resolveSufficientDataStatus(this.snapshot());
  }

  private snapshot(): ProcessPanelState {
    return {
      currentConfig: this.currentConfig,
      parameterSets: this.parameterSets,
      coverageErrors: this.coverageErrors,
      zones: this.zones,
      isConvertingCover: this.isConvertingCover,
      isCollapsed: this.isCollapsed,
    };
  }

  private syncCtaButton(): void {
    const btn = this.container.querySelector('#btn-cta-process') as HTMLButtonElement | null;
    const btnMini = this.container.querySelector('#btn-cta-process-mini') as HTMLButtonElement | null;
    const notice = this.container.querySelector('#cta-process-notice') as HTMLElement | null;
    const status = this.getSufficientDataStatus();

    if (btn) {
      btn.disabled = !status.canGenerate;
      btn.title = status.tooltip;
    }
    if (btnMini) {
      btnMini.disabled = !status.canGenerate;
      btnMini.title = status.tooltip;
      btnMini.classList.toggle('is-ready', status.canGenerate);
    }
    if (notice) {
      notice.className = `cta-notice ${status.canGenerate ? 'is-ready' : 'is-warning'}`;
      notice.textContent = status.notice;
    }
  }

  private render(): void {
    const state = this.snapshot();
    const status = resolveSufficientDataStatus(state);
    const view = buildViewData(state);

    // Apply class to parent column or workspace container
    const processMount = this.container.closest('.column-process');
    const workspaceCols = this.container.closest('.workspace-columns');
    if (processMount) {
      processMount.classList.toggle('is-collapsed-rail', this.isCollapsed);
    }
    if (workspaceCols) {
      workspaceCols.classList.toggle('is-sidebar-collapsed', this.isCollapsed);
    }

    this.container.innerHTML = this.isCollapsed
      ? renderRail(state, view, status)
      : renderExpanded(state, view, status);
    const toggle = () => this.toggleCollapse();
    if (this.isCollapsed) {
      bindRailEvents(this.container, this.handlers, toggle);
    } else {
      bindExpandedEvents(this.container, this.handlers, toggle);
    }
  }
}
