// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Bank Drawer (Thin Orchestrator Facade)
// Delegates tabs, chips, shell lifecycle, and Axionik actions to `./bank/*`.
// ─────────────────────────────────────────────────────────

import { bindBankCards } from '@abdsynths/shared/components/bank/bankCard.js';
import { evaluateNeuronDb } from '@abdsynths/shared/formats/neuron';
import { onAppLocaleChange } from '../core/i18n.ts';
import type { BankSummary } from '../core/types.ts';
import { renderBankChipsRow, updateBankFooterSelection } from './bank/bankChipsController.ts';
import {
  checkBrowserStorageQuota,
  initBankDrawerShell,
  refreshBankLibrary,
  syncBankShellLocale,
} from './bank/bankShellLifecycle.ts';
import { renderAxionikTab } from './bank/renderAxionikTab.ts';
import { renderLibraryTab } from './bank/renderLibraryTab.ts';
import { confirmClearBankModels, renderModelsTab } from './bank/renderModelsTab.ts';
import { renderPresetsTab } from './bank/renderPresetsTab.ts';
import {
  createInitialBankDrawerState,
  getPresetCategoryInfo,
  type BankCardBindingHandlers,
  type BankDrawerHandlers,
  type BankDrawerHost,
  type BankDrawerOptions,
  type BankDrawerShell,
  type BankDrawerState,
  type BankTab,
} from './bank/types.ts';
import {
  pushOverlayEscape,
  removeOverlayEscape,
  type OverlayStackToken,
} from './overlayStack.ts';

export { getPresetCategoryInfo };
export type { BankTab, BankDrawerOptions, BankDrawerHandlers };

export class BankDrawer {
  private readonly handlers: BankDrawerHandlers;
  private readonly state: BankDrawerState;
  private readonly host: BankDrawerHost;
  private shell: BankDrawerShell | null = null;
  private unbindCards: (() => void) | null = null;
  private chipsUnbind: (() => void) | null = null;
  private escapeToken: OverlayStackToken | null = null;

  constructor(container: HTMLElement, handlers: BankDrawerHandlers, options?: BankDrawerOptions) {
    this.handlers = handlers;
    this.state = createInitialBankDrawerState(options?.visibleTabs ?? ['models', 'presets']);
    this.host = this.buildHost();
    this.shell = initBankDrawerShell(this.host, container);
    renderBankChipsRow(this.host);
    onAppLocaleChange(() => {
      if (this.shell) syncBankShellLocale(this.shell, this.state.visibleTabs);
      this.updateCounters();
      renderBankChipsRow(this.host);
      this.renderActiveTab();
    });
  }

  public setBank(bank: BankSummary, selectedSlot?: number | null): void {
    this.state.currentBank = bank;
    this.state.dbEvaluation = evaluateNeuronDb(bank.models, bank.presets);
    if (selectedSlot !== undefined) this.state.selectedSlot = selectedSlot;
    this.state.selectedPresetSlot = null;
    this.updateCounters();
    renderBankChipsRow(this.host);
    this.renderActiveTab();
  }

  public refreshBank(): void {
    refreshBankLibrary(this.host);
  }

  public setSelectedSlot(slot: number | null): void {
    this.state.selectedSlot = slot;
    this.renderActiveTab();
    this.updateFooterSelection();
  }

  public setSelectedLibrary(slot: number | null): void {
    this.state.selectedLibrarySlot = slot;
    this.renderActiveTab();
    this.updateFooterSelection();
  }

  public setSelectedPreset(presetSlot: number | null): void {
    this.state.selectedPresetSlot = presetSlot;
    this.renderActiveTab();
    this.updateFooterSelection();
  }

  public isVisible(): boolean {
    return this.state.isOpen;
  }

  public toggle(): void {
    if (this.state.isOpen) this.close();
    else this.open();
  }

  public open(): void {
    this.state.isOpen = true;
    this.shell?.element.classList.remove('is-closed');
    this.shell?.element.classList.add('is-open');
    removeOverlayEscape(this.escapeToken);
    this.escapeToken = pushOverlayEscape({
      onEscape: () => this.close(),
      isBlockingModal: false,
      element: this.shell?.element ?? null,
    });
    this.shell?.focusSearch();
    checkBrowserStorageQuota(this.shell);
  }

  public openLibraryTab(): void {
    this.state.activeTab = 'library';
    this.shell?.element.querySelector<HTMLElement>('[data-tab="library"]')?.click();
    this.refreshLibraryView();
    this.open();
  }

  public refreshLibraryView(): void {
    this.updateCounters();
    renderBankChipsRow(this.host);
    if (this.state.activeTab === 'library') {
      this.renderActiveTab();
    }
  }

  public close(): void {
    this.state.isOpen = false;
    this.shell?.element.classList.remove('is-open');
    this.shell?.element.classList.add('is-closed');
    removeOverlayEscape(this.escapeToken);
    this.escapeToken = null;
  }

  public destroy(): void {
    removeOverlayEscape(this.escapeToken);
    this.escapeToken = null;
    this.unbindCards?.();
    this.unbindCards = null;
    this.chipsUnbind?.();
    this.chipsUnbind = null;
    this.shell?.destroy();
    this.shell = null;
  }

  private updateCounters(): void {
    if (!this.shell) return;
    this.shell.setTabCount('models', this.state.currentBank?.models.length ?? 0);
    this.shell.setTabCount('presets', this.state.currentBank?.presets.length ?? 0);
    this.shell.setTabCount('library', this.handlers.onRequestLibrary?.().length ?? 0);
    this.updateFooterSelection();
  }

  private updateFooterSelection(): void {
    if (this.shell) updateBankFooterSelection(this.state, this.handlers, this.shell);
  }

  private renderActiveTab(): void {
    if (this.state.activeTab === 'presets') renderPresetsTab(this.host);
    else if (this.state.activeTab === 'library') renderLibraryTab(this.host);
    else if (this.state.activeTab === 'axionik') renderAxionikTab(this.host);
    else renderModelsTab(this.host);
  }

  private bindCards(handlers: BankCardBindingHandlers): void {
    this.unbindCards?.();
    this.unbindCards = this.shell ? bindBankCards(this.shell.contentEl, handlers) : null;
  }

  private buildHost(): BankDrawerHost {
    return {
      state: this.state,
      handlers: this.handlers,
      getShell: () => this.shell,
      setChipsUnbind: (fn) => { this.chipsUnbind?.(); this.chipsUnbind = fn; },
      renderActiveTab: () => this.renderActiveTab(),
      renderChips: () => renderBankChipsRow(this.host),
      updateCounters: () => this.updateCounters(),
      updateFooterSelection: () => this.updateFooterSelection(),
      bindCards: (h) => this.bindCards(h),
      setSelectedSlot: (slot) => this.setSelectedSlot(slot),
      setSelectedLibrary: (slot) => this.setSelectedLibrary(slot),
      setSelectedPreset: (presetSlot) => this.setSelectedPreset(presetSlot),
      servePreset: (slot, name, idx) => this.handlers.onSelectPreset ? this.handlers.onSelectPreset(slot, name, idx) : this.handlers.onSelectModel(idx),
      refreshBank: () => this.refreshBank(),
      confirmClearModels: () => confirmClearBankModels(this.host),
      close: () => this.close(),
    };
  }
}
