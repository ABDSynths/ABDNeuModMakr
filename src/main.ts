// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Application Entry Point
// Assembles UI with WebAudioPipeline and ABDShared design system
// ─────────────────────────────────────────────────────────

import './style.css';

import { SamplerArticulationEngine } from '@abdsynths/shared/formats/sampler';
import {
  createCoreService,
  type CoreService,
  type PipelineChecklistSelection,
  type ProcessConfig,
  type Session,
  type SublibraryInfo,
  type Zone,
} from './core';
import { bridgeClient, type AxionikDbModelEntry } from './core/bridge/BridgeClient';
import { evaluateConfigHealth, STORAGE_KEY_CONFIG_HEALTH_ON_BOOT } from './core/configHealth';
import { safeStorageGet, safeStorageSet } from './core/storage/safeStorage';
import {
  handleAutoLoopAllZones as runAutoLoopAllZones,
  handleCoverImageUpload as runCoverImageUpload,
  handleToggleAiAssistance as runToggleAiAssistance,
  openAudioChopper as runOpenAudioChopper,
  openLoopEditor as runOpenLoopEditor,
} from './app/bootstrap/appActions';
import type {
  AiCoverGeneratorModal,
  AppContext,
  AppNavbar,
  AudioChopperModal,
  AudioRecorderModal,
  BankDrawer,
  BatchProcessorModal,
  ConfigHealthModal,
  CopilotShell,
  ExportDestinationModal,
  KeyboardStrip,
  LoopEditorModal,
  ModelConfigModal,
  MusicianWizardModal,
  ProcessModal,
  ProcessPanel,
  RawSamplerExportModal,
  SettingsModal,
  SpectralView,
  TelemetryDrawer,
  UniversalImportModal,
  ZoneInspector,
  ZoneRibbon,
} from './app/bootstrap/appContext';
import {
  bindCoreEvents,
  initWorkspaceSubsystems,
  refreshAppUI,
  toggleSpectralPanel as runToggleSpectralPanel,
  updateSpectralView as runUpdateSpectralView,
} from './app/bootstrap/coreEventsAndRefresh';
import { executeSingleModelProcess as runSingleModelProcess } from './app/bootstrap/processExecution';
import { ThemeController } from './app/bootstrap/themeController';
import { initAppModalsAndControllers } from './app/bootstrap/wireAppControllers';
import type { ImportHandlers } from './app/importHandlers';
import type { MenuActions } from './app/menuActions';
import { renderBootRecoveryBanner } from './ui/bootRecovery';

class App implements AppContext {
  public readonly core: CoreService = createCoreService();
  public readonly articulationEngine = new SamplerArticulationEngine();
  public readonly theme = new ThemeController();

  public session: Session | null = null;
  public selectedZoneId: string | null = null;
  public axionikModels: AxionikDbModelEntry[] = [];
  public sublibraries: SublibraryInfo[] = [];
  public isSpectralVisible = false;

  public navbar!: AppNavbar;
  public ribbon!: ZoneRibbon;
  public inspector!: ZoneInspector;
  public spectralView!: SpectralView;
  public processPanel!: ProcessPanel;
  public keyboard!: KeyboardStrip;
  public processModal!: ProcessModal;
  public telemetryDrawer!: TelemetryDrawer;
  public copilotShell!: CopilotShell;
  public bankDrawer!: BankDrawer;
  public settingsModal!: SettingsModal;
  public batchModal!: BatchProcessorModal;
  public modelConfigModal!: ModelConfigModal;
  public aiCoverModal!: AiCoverGeneratorModal;
  public audioChopperModal!: AudioChopperModal;
  public audioRecorderModal!: AudioRecorderModal;
  public loopEditorModal!: LoopEditorModal;
  public rawSamplerExportModal!: RawSamplerExportModal;
  public exportDestinationModal!: ExportDestinationModal;
  public universalImportModal!: UniversalImportModal;
  public musicianWizardModal!: MusicianWizardModal;
  public configHealthModal!: ConfigHealthModal;
  public imports!: ImportHandlers;
  public menus!: MenuActions;

  constructor() {
    this.theme.setOnApplied((state) => {
      this.navbar?.setThemeState(state);
      this.spectralView?.refreshTheme();
      this.telemetryDrawer?.addLog(
        `Theme: ${state.family} (${state.mode.toUpperCase()}) -> ${state.theme}`
      );
    });
    initAppModalsAndControllers(this);
  }

  public async init(): Promise<void> {
    this.theme.applyInitialDomTheme();
    await this.core.init();
    this.session = this.core.getSession() ?? (await this.core.newSession('Default Session'));
    this.selectedZoneId = this.session.zones[0]?.id || null;
    this.buildDom();
    initWorkspaceSubsystems(this);
    bindCoreEvents(this);
    this.refreshUI();
    this.checkStartupConfigHealth();
  }

  private checkStartupConfigHealth(): void {
    const health = evaluateConfigHealth();
    this.navbar.updateConfigHealthBadge(health.hasMissingMandatory, health.hasMissingOptional);
    const showOnBoot = safeStorageGet(STORAGE_KEY_CONFIG_HEALTH_ON_BOOT) !== 'false';
    const shown = safeStorageGet('neumodmakr_boot_health_shown', 'session') === 'true';
    if (health.hasMissingMandatory || (showOnBoot && !shown && health.hasMissingOptional)) {
      safeStorageSet('neumodmakr_boot_health_shown', 'true', 'session');
      this.configHealthModal.open();
    }
  }

  private buildDom(): void {
    const root = document.querySelector<HTMLDivElement>('#app')!;
    root.innerHTML = `<div class="app-shell" id="app-shell"><header id="navbar-container"></header><main class="workspace-canvas" id="workspace-canvas"><section class="workspace-columns"><div class="column-process" id="process-mount"></div><div class="column-left-stack"><div class="column-inspector" id="inspector-mount"></div><div class="column-spectral is-collapsed" id="spectral-mount"></div></div></section><section class="zone-ribbon-container" id="ribbon-mount"></section><section class="keyboard-section" id="keyboard-mount"></section></main><div id="drawers-container"></div><aside id="copilot-mount" class="copilot-shell-slot"></aside><div id="modals-container"></div></div>`;
  }

  public async refreshAxionikModels(): Promise<void> {
    if (!bridgeClient.isConnected()) return;
    const libPath = safeStorageGet('abd_axionikdb_path')?.trim() || '';
    if (!libPath) return;
    try {
      this.axionikModels = await bridgeClient.scanAxionikDb(libPath);
      this.sublibraries = await this.core.listSublibraries();
    } catch { /* transient ignore */ }
  }

  public getActiveZone(): Zone | null {
    if (!this.session) return null;
    return this.session.zones.find((z) => z.id === this.selectedZoneId) || this.session.zones[0] || null;
  }

  public getActiveZoneIndex(): number {
    if (!this.session) return 0;
    const idx = this.session.zones.findIndex((z) => z.id === this.selectedZoneId);
    return idx >= 0 ? idx : 0;
  }

  public refreshUI(): void { refreshAppUI(this); }
  public updateSpectralView(activeZone: Zone | null): void { runUpdateSpectralView(this, activeZone); }
  public toggleSpectralPanel(): void { runToggleSpectralPanel(this); }
  public async handleCoverImageUpload(file: File): Promise<void> { await runCoverImageUpload(this, file); }
  public async handleStartProcess(): Promise<void> { if (this.session) this.batchModal.openForActiveSession(); }
  public async executeSingleModelProcess(config: ProcessConfig, options: { forceReanalyzeImported: boolean; checklist: PipelineChecklistSelection }): Promise<void> { await runSingleModelProcess(this, config, options); }
  public handleToggleAiAssistance(): void { runToggleAiAssistance(this); }
  public async openAudioChopper(): Promise<void> { await runOpenAudioChopper(this); }
  public openLoopEditor(): void { runOpenLoopEditor(this); }
  public async handleAutoLoopAllZones(): Promise<number> { return runAutoLoopAllZones(this); }
}

try {
  const app = new App();
  app.init().catch((err) => { renderBootRecoveryBanner(err); });
} catch (err) {
  renderBootRecoveryBanner(err);
}
