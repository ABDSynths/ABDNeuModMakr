// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CopilotShell Orchestration, Tool Catalog & Telemetry Forwarders
// ─────────────────────────────────────────────────────────

import {
  CopilotOrchestrator,
  LocalLlmClient,
  CloudByokClient as SharedCloudByokClient,
} from '@abdsynths/shared/ai';
import { CopilotShell } from '@abdsynths/shared/components/copilot';
import {
  resolveActiveModalFromDocument,
  type ActiveCopilotModalName,
} from '../../core/ai/copilot/activeModalResolver';
import { copilotUndoStack } from '../../core/ai/copilot/copilotUndoStack';
import { getNeuronKnowledgeBase } from '../../core/ai/copilot/neuronManualKb';
import { createNeuronToolsCatalog } from '../../core/ai/copilot/neuronToolsCatalog';
import { buildSessionContext } from '../../core/ai/copilot/sessionContextBuilder';
import { bridgeClient } from '../../core/bridge/BridgeClient';
import { getAppLocale, onAppLocaleChange } from '../../core/i18n';
import type { AppContext } from './appContext';
import { navigateCopilotTarget } from './copilotNavigate';

function resolveActiveModalName(): ActiveCopilotModalName {
  return resolveActiveModalFromDocument(document);
}

export function createCopilotShell(
  ctx: AppContext,
  copilotMount: HTMLElement | null,
  appShellEl: HTMLElement | null,
  modalsMount: HTMLElement
): CopilotShell {
  const localLlm = new LocalLlmClient();
  if (bridgeClient.isConnected()) {
    localLlm.setCorsRelay((req) => bridgeClient.proxyLocalLlmRequest(req));
  }
  bridgeClient.subscribe(() => {
    if (bridgeClient.isConnected()) {
      localLlm.setCorsRelay((req) => bridgeClient.proxyLocalLlmRequest(req));
    } else {
      localLlm.setCorsRelay(undefined);
    }
  });

  const neuronCatalog = createNeuronToolsCatalog(ctx.core, {
    refreshUI: () => {
      ctx.session = ctx.core.getSession() ?? ctx.session;
      ctx.refreshUI();
    },
    openModal: (target) => {
      if (target === 'musician-wizard') ctx.musicianWizardModal.open();
      else if (target === 'loop-editor') ctx.openLoopEditor();
      else if (target === 'audio-chopper') void ctx.openAudioChopper();
      else if (target === 'audio-recorder') ctx.audioRecorderModal.open();
      else if (target === 'batch-processor') ctx.batchModal.open();
      else if (target === 'model-config') ctx.modelConfigModal.open('general');
      else if (target === 'export-destination') ctx.exportDestinationModal.open();
      else if (target === 'bank-drawer') ctx.bankDrawer.toggle();
      else if (target === 'settings-ai') ctx.settingsModal.open('copilot');
    },
    toggleSpectral: (visible) => {
      if (visible && !ctx.isSpectralVisible) ctx.toggleSpectralPanel();
      else if (!visible && ctx.isSpectralVisible) ctx.toggleSpectralPanel();
    },
    auditionZone: (mode) => {
      if (mode === 'stop') {
        ctx.core.stopAudition();
        return;
      }
      const active = ctx.getActiveZone();
      if (!active) return;
      const safeMode =
        mode === 'resynthesis' || mode === 'enhanced' || mode === 'resynator_v2'
          ? mode
          : 'original';
      void ctx.core.auditionZoneComparison(active.id, safeMode, active.rootKey);
    },
    openPreflight: () => {
      void ctx.handleStartProcess();
    },
    autoLoopAllZones: () => ctx.handleAutoLoopAllZones(),
    getActiveZoneId: () => ctx.getActiveZone()?.id ?? null,
    selectZone: (zoneId) => {
      ctx.selectedZoneId = zoneId;
      ctx.refreshUI();
    },
  });

  const orchestrator = new CopilotOrchestrator(
    localLlm,
    new SharedCloudByokClient()
  );
  for (const t of neuronCatalog) {
    orchestrator.registerTool(t);
  }

  copilotUndoStack.setRestoreHandler(async (serialized) => {
    ctx.session = await ctx.core.loadSessionFromJson(serialized);
    ctx.selectedZoneId = ctx.session?.zones[0]?.id ?? null;
    ctx.refreshUI();
    return true;
  });

  const copilotShell = new CopilotShell({
    container: copilotMount,
    hostShellEl: appShellEl,
    modalsRootEl: modalsMount,
    dockMinViewportWidth: 1550,
    orchestrator,
    getHostContext: () => buildSessionContext(ctx.core, resolveActiveModalName(), ctx.selectedZoneId),
    onUndoLastAction: async () => copilotUndoStack.undoLast(),
    onExecuteAction: async (action) => orchestrator.executeApprovedAction(action),
    onNavigateTarget: (targetId) => navigateCopilotTarget(ctx, targetId),
    kbArticles: getNeuronKnowledgeBase(getAppLocale()),
    i18n: { getLocale: () => getAppLocale() },
  });

  onAppLocaleChange((nextLocale) => {
    const shell = copilotShell as unknown as {
      kbArticles?: ReturnType<typeof getNeuronKnowledgeBase>;
      container?: HTMLElement | null;
    };
    shell.kbArticles = getNeuronKnowledgeBase(nextLocale);
    copilotShell.applyI18n();
    copilotShell.refreshDeterministicHud();
    const manualInput = shell.container?.querySelector<HTMLInputElement>('#copilot-manual-search');
    copilotShell.searchManual(manualInput?.value ?? '');
  });

  ctx.telemetryDrawer.setForwarders({
    onLog: (msg) => {
      copilotShell.addLogEntry(msg);
    },
    onAudit: () => {
      copilotShell.refreshDeterministicHud();
    },
    onToggle: () => {
      copilotShell.setActiveTab('log');
      copilotShell.toggle(true);
    },
  });

  return copilotShell;
}
