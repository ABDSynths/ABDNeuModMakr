import { createSynthNavBar, type SynthNavBarInstance } from '@abdsynths/shared/components';
import { ICONS } from './icons';
import { toast } from './notify';
import { escHtml } from './escape';
import { getAppLocale, setAppLocale, onAppLocaleChange, tApp, type AppLocale } from '../core/i18n';
import { cloudByokClient } from '../core/ai/CloudByokClient';
import { webNeuralEngine } from '../core/ai/WebNeuralEngine';
import { resolveAiSystemStatus } from '../core/ai/aiHonesty';
import type { Session, HistoryState, TargetFormat, WorkingMode, AiAssistanceConfig } from '../core/types';
import type { SettingsModalTab } from './settings/types';
import type { NavbarHandlers } from './navbar/types';
import { buildNavbarMenus } from './navbar/menusBuilder';
import { dispatchNavbarMenuAction } from './navbar/actionDispatcher';
import { showNavbarDocModal, type DocModalState } from './navbar/docModal';
import { bindNavbarSlotEvents, refreshNavbarLocaleElements } from './navbar/mountBindings';
import {
  buildRightSlotHtml,
  getLangButtonTitle,
  NAVBAR_ABOUT_DIALOG,
  renderConfigHealthBadgeDom,
  renderHudHistoryButtons,
  renderHudSessionState,
  renderLangButtonDom,
  renderThemeModeButtonDom,
} from './navbar/hudRenderer';

export type { NavbarHandlers, SettingsModalTab };

export class AppNavbar {
  private container: HTMLElement;
  private handlers: NavbarHandlers;
  private navBarInstance: SynthNavBarInstance | null = null;
  private statusElement: HTMLElement | null = null;
  private coverageElement: HTMLElement | null = null;
  private aiPillElement: HTMLElement | null = null;
  private aiTextElement: HTMLElement | null = null;
  private undoBtn: HTMLButtonElement | null = null;
  private redoBtn: HTMLButtonElement | null = null;
  private docModalState: DocModalState = { el: null, trap: null };
  private themeModeBtn: HTMLButtonElement | null = null;
  private langBtn: HTMLButtonElement | null = null;
  private currentTheme = 'neuron-light';
  private currentThemeFamily = 'neuron';
  private currentThemeMode: 'light' | 'dark' = 'light';
  private currentLocale: AppLocale = getAppLocale();
  private currentTargetFormat: TargetFormat = 'dual';
  private currentWorkingMode: WorkingMode = 'classic';
  private lastSession: Session | null = null;
  private lastCoverage: string[] = [];
  private lastIsBridgeConnected = false;
  private lastHistory: HistoryState | null = null;

  constructor(container: HTMLElement, handlers: NavbarHandlers) {
    this.container = container;
    this.handlers = handlers;
  }

  public mount(initialSession: Session, initialCoverage: string[], initialTheme = 'neuron-light'): void {
    this.currentTheme = initialTheme;
    this.currentTargetFormat = initialSession.processConfig.targetFormat ?? 'dual';
    this.lastSession = initialSession;
    this.lastCoverage = initialCoverage;

    const brand = { title: '', subtitle: '', logoHtml: `<span class="neuron-logo-mark" title="MODELmaker">${ICONS.cpu}</span>` };
    const centerSlot = document.createElement('div');
    centerSlot.className = 'nav-hud-center';
    const isInitExt = (initialSession.processConfig.workingMode ?? 'classic') === 'extended';
    const initName = isInitExt ? (initialSession.processConfig.expandedName || initialSession.processConfig.modelName) : initialSession.processConfig.modelName;
    const initSlot = String(initialSession.processConfig.modelNumber).padStart(3, '0');
    const es = this.currentLocale === 'es';
    const initCharInfo = isInitExt ? `${initName.length} ${es ? 'car. (Extended)' : 'chars (Extended)'}` : `${initName.length}/11 ${es ? 'car.' : 'chars'}`;
    centerSlot.innerHTML = `
      <div class="hud-pill hud-model-pill" title="${es ? 'Ranura activa, nombre del modelo y longitud' : 'Active target model slot, hardware name, and character length'}">
        <span class="hud-label" id="hud-model-label">${tApp('navbar.hudTargetModel')}</span>
        <span class="hud-value hud-model-name" id="hud-model-name">#${initSlot} &bull; ${escHtml(initName)} &bull; ${initCharInfo}</span>
      </div>
      <div class="nav-coverage-wrap">
        <div class="hud-pill hud-coverage-pill" id="hud-coverage-pill" data-ai-target="btn-auto-repair" title="${initialCoverage.length === 0 ? tApp('navbar.hudMidiTooltipOk') : tApp('navbar.hudMidiTooltipErr')}">
          <span class="hud-icon">${initialCoverage.length === 0 ? ICONS.check : ICONS.piano}</span>
          <span class="hud-coverage-text">${initialCoverage.length === 0 ? tApp('navbar.hudMidiOk') : `${initialCoverage.length} ${tApp('navbar.hudMidiGaps')}`}</span>
        </div>
        <div class="nav-coverage-popover" id="hud-coverage-popover"></div>
      </div>
      <div class="hud-pill hud-ai-pill is-ai-off" id="hud-ai-pill" data-ai-target="nav-ai-status-pill" title="${es ? 'Modo DSP algorítmico (IA desactivada). Pulsa para configurar la asistencia IA.' : 'Algorithmic DSP mode (AI Off). Click to configure AI assistance.'}">
        <span class="hud-ai-icon">${ICONS.ai}</span>
        <span class="hud-ai-text" id="hud-ai-text">${tApp('aiStatus.disabledBadge')}</span>
        <span class="hud-ai-chevron">${ICONS.settings}</span>
      </div>`;

    const rightSlot = document.createElement('div');
    rightSlot.className = 'nav-hud-right';
    rightSlot.innerHTML = buildRightSlotHtml(this.currentLocale, this.currentThemeMode, getLangButtonTitle(this.currentLocale));

    this.navBarInstance = createSynthNavBar({
      container: this.container, brand, menus: buildNavbarMenus(this.currentLocale), centerSlot, rightSlot, enableGlobalShortcuts: false,
      activeValues: { setWorkingMode: 'classic', setTargetFormat: this.currentTargetFormat, selectTheme: this.currentTheme, selectThemeFamily: this.currentThemeFamily, setThemeMode: this.currentThemeMode, setLocale: this.currentLocale },
      aboutDialog: NAVBAR_ABOUT_DIALOG,
      onAction: (action: string, value?: unknown) => dispatchNavbarMenuAction(this.handlers, { setLocale: (l) => this.setLocale(l), toggleLocale: () => this.toggleLocale(), showDocModal: (m) => this.showDocModal(m) }, action, value),
    });

    this.statusElement = centerSlot.querySelector('#hud-model-name');
    this.coverageElement = centerSlot.querySelector('#hud-coverage-pill');
    this.aiPillElement = centerSlot.querySelector('#hud-ai-pill');
    this.aiTextElement = centerSlot.querySelector('#hud-ai-text');
    this.undoBtn = rightSlot.querySelector('#nav-btn-undo');
    this.redoBtn = rightSlot.querySelector('#nav-btn-redo');
    this.langBtn = rightSlot.querySelector('#nav-btn-lang');
    this.themeModeBtn = rightSlot.querySelector('#nav-btn-theme-mode');
    this.updateAiState(initialSession.processConfig.aiConfig);
    bindNavbarSlotEvents({
      handlers: this.handlers, centerSlot, rightSlot, coverageElement: this.coverageElement, aiPillElement: this.aiPillElement,
      undoBtn: this.undoBtn, redoBtn: this.redoBtn, langBtn: this.langBtn, themeModeBtn: this.themeModeBtn,
      getCoverageState: () => ({ session: this.lastSession, coverage: this.lastCoverage }),
      onToggleLocale: () => this.toggleLocale(),
    });
    onAppLocaleChange((nextLocale) => {
      this.currentLocale = nextLocale;
      renderLangButtonDom(this.langBtn, nextLocale);
      this.refreshLocaleUI();
      this.syncActiveMenuChecks();
    });
  }

  private refreshLocaleUI(): void {
    this.navBarInstance?.setMenus(buildNavbarMenus(this.currentLocale));
    refreshNavbarLocaleElements(this.container, this.currentLocale, this.currentThemeMode);
    if (this.lastSession) this.updateSession(this.lastSession, this.lastCoverage, this.lastIsBridgeConnected);
    if (this.lastHistory) this.updateHistory(this.lastHistory);
  }

  public setLocale(locale: AppLocale): void {
    if (locale !== 'es' && locale !== 'en') return;
    setAppLocale(locale);
    this.currentLocale = locale;
    renderLangButtonDom(this.langBtn, locale);
    this.refreshLocaleUI();
    this.syncActiveMenuChecks();
    this.handlers.onSetLocale?.(locale);
  }

  public toggleLocale(): void {
    this.setLocale(this.currentLocale === 'es' ? 'en' : 'es');
    toast(tApp('settings.langChangedToast'), 'info');
    this.handlers.onToggleLocale?.();
  }

  public setSpectralVisible(visible: boolean): void { this.container.querySelector('#nav-btn-spectral')?.classList.toggle('is-active', visible); }
  public setTheme(theme: string): void { this.currentTheme = theme; this.syncActiveMenuChecks(); }

  public setThemeState(state: { theme: string; family: string; mode: 'light' | 'dark' }): void {
    this.currentTheme = state.theme;
    this.currentThemeFamily = state.family;
    this.currentThemeMode = state.mode;
    renderThemeModeButtonDom(this.themeModeBtn, state.mode, this.currentLocale);
    this.syncActiveMenuChecks();
  }

  public updateSession(session: Session, coverageErrors: string[], isBridgeConnected = false): void {
    this.lastSession = session;
    this.lastCoverage = coverageErrors;
    this.lastIsBridgeConnected = isBridgeConnected;
    this.currentTargetFormat = session.processConfig.targetFormat ?? 'dual';
    this.currentWorkingMode = session.processConfig.workingMode ?? 'classic';
    this.syncActiveMenuChecks();
    this.updateAiState(session.processConfig.aiConfig, isBridgeConnected);
    renderHudSessionState(this.statusElement, this.coverageElement, session, coverageErrors, this.currentLocale);
  }

  public updateAiState(aiConfig?: AiAssistanceConfig, isBridgeConnected = false): void {
    if (!this.aiPillElement || !this.aiTextElement) return;
    const byok = cloudByokClient.getConfig();
    const status = resolveAiSystemStatus({ aiConfig, isBridgeConnected, isCloudReady: Boolean(byok.enabled && cloudByokClient.hasValidKey()), localProvider: webNeuralEngine.getDeviceStatus().activeProvider });
    this.aiPillElement.className = `hud-pill hud-ai-pill ${status.pillClass}`;
    this.aiPillElement.dataset.aiMode = status.mode;
    this.aiTextElement.textContent = status.badgeText;
    this.aiPillElement.title = status.tooltip;
  }

  private syncActiveMenuChecks(): void {
    this.navBarInstance?.setActiveValues({ setWorkingMode: this.currentWorkingMode, setTargetFormat: this.currentTargetFormat, selectTheme: this.currentTheme, selectThemeFamily: this.currentThemeFamily, setThemeMode: this.currentThemeMode, setLocale: this.currentLocale });
  }

  public updateHistory(history: HistoryState): void {
    this.lastHistory = history;
    renderHudHistoryButtons(this.undoBtn, this.redoBtn, history, this.currentLocale);
  }

  public setProcessing(isProcessing: boolean): void { this.container.classList.toggle('is-processing', isProcessing); }
  public showDocModal(mode: 'manual' | 'specs'): void { showNavbarDocModal(this.docModalState, mode); }

  public updateConfigHealthBadge(hasMissingMandatory: boolean, hasMissingOptional: boolean): void {
    renderConfigHealthBadgeDom(this.container, hasMissingMandatory, hasMissingOptional);
  }
}
