// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — ImportHandlers & MenuActions Controller Wiring
// ─────────────────────────────────────────────────────────

import { DEFAULT_AI_ASSISTANCE_CONFIG, type Session } from '../../core';
import { ImportHandlers } from '../importHandlers';
import { MenuActions } from '../menuActions';
import { bridgeClient } from '../../core/bridge/BridgeClient.ts';
import { getAppLocale } from '../../core/i18n.ts';
import { createLibraryPickerAdapter } from '../../ui/bank/libraryPickerAdapter.ts';
import { confirmDialog } from '../../ui/notify.ts';
import type { AppContext } from './appContext';
import {
  createAiCoverModal,
  createExportModals,
  createModelConfigModal,
  createSettingsAndHealthModals,
} from './wireModalsCore';
import { createBatchModal, createUniversalImportModal } from './wireModalsImport';
import {
  createAudioChopperModal,
  createAudioRecorderModal,
  createLoopEditorModal,
} from './wireModalsMedia';
import { createMusicianWizardModal } from './wireMusicianWizard';

export function initAppModalsAndControllers(ctx: AppContext): void {
  ctx.modelConfigModal = createModelConfigModal(ctx);
  ctx.aiCoverModal = createAiCoverModal(ctx);
  ctx.audioChopperModal = createAudioChopperModal(ctx);
  ctx.audioRecorderModal = createAudioRecorderModal(ctx);
  ctx.loopEditorModal = createLoopEditorModal(ctx);
  const exportsModals = createExportModals(ctx);
  ctx.rawSamplerExportModal = exportsModals.rawSamplerExportModal;
  ctx.exportDestinationModal = exportsModals.exportDestinationModal;
  ctx.universalImportModal = createUniversalImportModal(ctx);
  const settingsAndHealth = createSettingsAndHealthModals(ctx);
  ctx.settingsModal = settingsAndHealth.settingsModal;
  ctx.configHealthModal = settingsAndHealth.configHealthModal;
  ctx.musicianWizardModal = createMusicianWizardModal(ctx);
  ctx.batchModal = createBatchModal(ctx);
  ctx.imports = createImportHandlers(ctx);
  ctx.menus = createMenuActions(ctx);

  bridgeClient.onUnauthorized(() => {
    const es = getAppLocale() === 'es';
    void confirmDialog(
      es
        ? 'El Companion Bridge rechazó la petición con 401 Unauthorized (token X-Bridge-Token ausente o incorrecto). ¿Abrir Ajustes → Bridge para configurarlo?'
        : 'Companion Bridge rejected the request with 401 Unauthorized (missing or invalid X-Bridge-Token). Open Settings → Bridge to configure it?',
      {
        title: 'Bridge 401 Unauthorized',
        confirmLabel: es ? 'Abrir Ajustes → Bridge' : 'Open Settings → Bridge',
        cancelLabel: es ? 'Cerrar' : 'Dismiss',
      }
    ).then((openSettings) => {
      if (openSettings) ctx.settingsModal.open('bridge');
    });
  });
}

export function createImportHandlers(ctx: AppContext): ImportHandlers {
  return new ImportHandlers({
    core: ctx.core,
    get session() {
      return ctx.session;
    },
    set session(value: Session | null) {
      ctx.session = value;
    },
    get selectedZoneId() {
      return ctx.selectedZoneId;
    },
    set selectedZoneId(value: string | null) {
      ctx.selectedZoneId = value;
    },
    log: (msg: string) => ctx.telemetryDrawer.addLog(msg),
    refresh: () => ctx.refreshUI(),
    get bank() {
      return ctx.bankDrawer;
    },
    get neuronDb() {
      return createLibraryPickerAdapter(ctx.bankDrawer);
    },
    onDropCoverImage: (file: File) => ctx.handleCoverImageUpload(file),
    onOpenUniversalImportFiles: (files) => ctx.universalImportModal.openWithFiles(files),
    onOpenBatchProcessorWithSf2: (buffer: ArrayBuffer, fileName: string) => {
      ctx.batchModal.loadSf2Buffer(buffer, fileName);
    },
    // Fase 35 — triage gate delivers pre-mapped candidates straight to preflight.
    onOpenBatchProcessorWithCandidates: (candidates, originTitle) => {
      ctx.batchModal.loadCandidates(candidates, originTitle);
    },
    onOpenBatchProcessorWithFiles: (files, originTitle) => {
      void ctx.batchModal.loadExpandedFiles(files, originTitle);
    },
    onOpenBatchProcessor: () => {
      ctx.batchModal.open();
    },
  });
}

export function createMenuActions(ctx: AppContext): MenuActions {
  return new MenuActions({
    core: ctx.core,
    imports: ctx.imports,
    shell: {
      getNavbar: () => ctx.navbar,
      getInspector: () => ctx.inspector,
      getSpectralView: () => ctx.spectralView,
      getTelemetry: () => ctx.telemetryDrawer,
      getBank: () => ctx.bankDrawer,
      getCopilot: () => ctx.copilotShell,
    },
    get session() {
      return ctx.session;
    },
    set session(value: Session | null) {
      ctx.session = value;
    },
    get selectedZoneId() {
      return ctx.selectedZoneId;
    },
    set selectedZoneId(value: string | null) {
      ctx.selectedZoneId = value;
    },
    themes: ctx.theme.themes,
    get themeIndex() {
      return ctx.theme.currentThemeIndex;
    },
    set themeIndex(value: number) {
      ctx.theme.currentThemeIndex = value;
    },
    log: (msg: string) => ctx.telemetryDrawer.addLog(msg),
    refresh: () => ctx.refreshUI(),
    getActiveZone: () => ctx.getActiveZone(),
    getActiveZoneIndex: () => ctx.getActiveZoneIndex(),
    handleStartProcess: () => ctx.handleStartProcess(),
    toggleSpectralPanel: () => ctx.toggleSpectralPanel(),
    openSettingsModal: (tab) =>
      ctx.settingsModal.open(
        tab ?? 'general',
        ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG
      ),
    openAiEngineModal: () =>
      ctx.settingsModal.open(
        'web',
        ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG
      ),
    openBridgeModal: () =>
      ctx.settingsModal.open(
        'bridge',
        ctx.session?.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG
      ),
    toggleAiAssistance: () => ctx.handleToggleAiAssistance(),
    selectThemeFamily: (family: string) => ctx.theme.setFamily(family),
    cycleThemeFamily: () => ctx.theme.cycleFamily(),
    setThemeMode: (mode: 'light' | 'dark') => ctx.theme.setMode(mode),
    toggleThemeMode: () => ctx.theme.toggleMode(),
    openBatchModal: () => ctx.batchModal.open(),
    openMusicianWizard: () => ctx.musicianWizardModal.open(),
    openModelConfig: (tab) => ctx.modelConfigModal.open(tab),
    openAiCoverGenerator: () => ctx.aiCoverModal.open(),
    openAudioChopper: () => void ctx.openAudioChopper(),
    openAudioRecorder: () => ctx.audioRecorderModal.open(),
    openLoopEditor: () => ctx.openLoopEditor(),
    autoLoopAllZones: () => void ctx.handleAutoLoopAllZones(),
    openRawSamplerExport: (fmt) => ctx.rawSamplerExportModal.open(fmt),
    openExportDestinationModal: () => ctx.exportDestinationModal.open(),
    openUniversalImportModal: () => ctx.universalImportModal.open(),
    openConfigHealthModal: () => ctx.configHealthModal.open(),
  });
}
