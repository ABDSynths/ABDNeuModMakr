// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Core Events, UI Refresh & Spectral Panel Sync
// ─────────────────────────────────────────────────────────

import type { CoreEvent, Zone } from '../../core';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import { AppNavbar } from '../../ui/Navbar';
import { toast } from '../../ui/notify';
import { pwaManager } from '../pwa';
import type { AppContext } from './appContext';
import { createBankDrawer, createTelemetryDrawer } from './wireBankDrawer';
import { createCopilotShell } from './wireCopilot';
import { createZoneInspector } from './wireInspector';
import { createKeyboardStrip } from './wireKeyboard';
import {
  createProcessModal,
  createProcessPanel,
  createSpectralView,
  createZoneRibbon,
} from './wireWorkspacePanels';

export function initWorkspaceSubsystems(ctx: AppContext): void {
  void ctx.refreshAxionikModels();
  const q = (sel: string): HTMLElement => document.querySelector<HTMLElement>(sel)!;
  const drawersMount = q('#drawers-container');
  const modalsMount = q('#modals-container');
  ctx.navbar = new AppNavbar(q('#navbar-container'), ctx.menus.buildNavbarHandlers());
  ctx.ribbon = createZoneRibbon(ctx, q('#ribbon-mount'));
  ctx.inspector = createZoneInspector(ctx, q('#inspector-mount'));
  ctx.spectralView = createSpectralView(ctx, q('#spectral-mount'));
  ctx.processPanel = createProcessPanel(ctx, q('#process-mount'));
  ctx.keyboard = createKeyboardStrip(ctx, q('#keyboard-mount'));
  ctx.telemetryDrawer = createTelemetryDrawer(ctx, drawersMount);
  ctx.bankDrawer = createBankDrawer(ctx, drawersMount);
  ctx.processModal = createProcessModal(ctx, modalsMount);
  ctx.copilotShell = createCopilotShell(
    ctx,
    document.querySelector<HTMLElement>('#copilot-mount'),
    q('#app-shell'),
    modalsMount
  );
  ctx.navbar.mount(ctx.session!, ctx.core.validateCoverage(), ctx.theme.resolveActiveTheme());
  // `subscribe` llama al listener de inmediato: debe ir tras montar el navbar.
  bridgeClient.subscribe(() => {
    void ctx.refreshAxionikModels();
    if (ctx.session) {
      ctx.navbar.updateAiState(ctx.session.processConfig.aiConfig, bridgeClient.isConnected());
    }
  });
  ctx.navbar.setThemeState({
    theme: ctx.theme.resolveActiveTheme(),
    family: ctx.theme.getCurrentFamily(),
    mode: ctx.theme.getCurrentMode(),
  });
  ctx.menus.bindKeyboardShortcuts();
  ctx.imports.bindGlobalDragAndDrop();
  ctx.menus.bindUnsavedChangesGuard();
  pwaManager.registerServiceWorker();
  bridgeClient.startAutoPolling(10000);
}

export function bindCoreEvents(ctx: AppContext): void {
  ctx.core.on((event: CoreEvent) => {
    switch (event.type) {
      case 'session-changed':
        ctx.session = event.session;
        ctx.refreshUI();
        break;
      case 'history-changed':
        ctx.navbar.updateHistory(event.history);
        break;
      case 'bank-updated':
        ctx.bankDrawer.setBank(event.bank, ctx.session?.processConfig.modelNumber ?? null);
        break;
      case 'process-progress':
        ctx.processModal.updateProgress(event.progress);
        ctx.navbar.setProcessing(event.progress.status === 'running');
        break;
      case 'process-complete':
        ctx.navbar.setProcessing(false);
        if (ctx.session) {
          const activeZone = ctx.getActiveZone();
          if (activeZone) {
            try {
              ctx.core.inspectZoneSpectrum(activeZone.id);
            } catch {
              // ignore
            }
          }
        }
        ctx.refreshUI();
        ctx.telemetryDrawer.addLog(
          `Model generated: #${event.model.slot} '${event.model.name}' (${event.model.zoneCount} zones)`
        );
        if (event.model.zonesAnalysis) {
          for (const za of event.model.zonesAnalysis) {
            ctx.telemetryDrawer.addLog(
              `Zone [${za.lowKey}..${za.highKey}] ${za.sampleName}: f0=${za.detectedF0Hz} Hz, ${za.gridNotice}, ${za.activePartials} partials, ${za.layerCount} layer(s), ${za.frameCount} frame(s)`
            );
          }
        }
        break;
      case 'process-error':
        ctx.navbar.setProcessing(false);
        ctx.telemetryDrawer.addLog(`Process error: ${event.error}`);
        toast(`Error during processing: ${event.error}`, 'error');
        break;
      case 'quota-warning':
        ctx.telemetryDrawer.addLog(`Quota warning: ${event.message}`);
        toast(event.message, 'info');
        break;
    }
  });
}

export function refreshAppUI(ctx: AppContext): void {
  if (!ctx.session) return;
  const errors = ctx.core.validateCoverage();
  const activeZone = ctx.getActiveZone();
  const extRegions = ctx.session.extendedRegions ?? [];
  const workingMode = ctx.session.processConfig.workingMode ?? 'classic';

  ctx.navbar.updateSession(ctx.session, errors, bridgeClient.isConnected());
  ctx.navbar.updateHistory(ctx.core.getHistoryState());
  ctx.ribbon.setZones(ctx.session.zones, ctx.selectedZoneId, extRegions, workingMode);
  ctx.inspector.setZone(
    activeZone,
    ctx.getActiveZoneIndex(),
    ctx.session.zones.length,
    ctx.session.zones,
    workingMode,
    ctx.session.processConfig.keyMappingMode
  );
  ctx.processPanel.setConfig(ctx.session.processConfig, {
    errors,
    zones: ctx.session.zones,
  });
  ctx.keyboard.setZones(ctx.session.zones, ctx.selectedZoneId, extRegions, workingMode);
  ctx.keyboard.setActiveZone(activeZone);
  ctx.telemetryDrawer.updateAudit(ctx.session, errors);
  ctx.updateSpectralView(activeZone);
  ctx.modelConfigModal?.updateConfig();
}

export function toggleSpectralPanel(ctx: AppContext): void {
  ctx.isSpectralVisible = !ctx.isSpectralVisible;
  const spectralMount = document.querySelector<HTMLElement>('#spectral-mount');
  const leftStack = document.querySelector<HTMLElement>('.column-left-stack');
  if (spectralMount) {
    spectralMount.classList.toggle('is-collapsed', !ctx.isSpectralVisible);
  }
  if (leftStack) {
    leftStack.classList.toggle('has-spectral-open', ctx.isSpectralVisible);
  }
  ctx.inspector.setSpectralVisible(ctx.isSpectralVisible);
  ctx.navbar.setSpectralVisible(ctx.isSpectralVisible);
  if (ctx.isSpectralVisible) {
    ctx.updateSpectralView(ctx.getActiveZone());
  }
}

export function updateSpectralView(ctx: AppContext, activeZone: Zone | null): void {
  if (!ctx.spectralView) return;
  if (!activeZone || !ctx.isSpectralVisible) {
    if (!activeZone) ctx.spectralView.setInspection(null);
    return;
  }
  try {
    const inspection = ctx.core.inspectZoneSpectrum(activeZone.id);
    ctx.spectralView.setInspection(inspection);
  } catch {
    ctx.spectralView.setInspection(null);
  }
}
