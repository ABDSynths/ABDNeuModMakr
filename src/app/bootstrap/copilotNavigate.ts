// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Copilot UI Target Navigation Dispatch
// ─────────────────────────────────────────────────────────

import type { AppContext } from './appContext';

export function navigateCopilotTarget(ctx: AppContext, targetId: string): void {
  if (targetId === 'nav-musician-wizard') {
    ctx.musicianWizardModal.open();
  } else if (targetId === 'nav-batch-processor') {
    ctx.batchModal.open();
  } else if (targetId === 'nav-import-samples' || targetId === 'nav-menu-file') {
    ctx.imports.triggerAudioImport('samples');
  } else if (targetId === 'process-start-btn' || targetId === 'nav-compile-btn') {
    void ctx.handleStartProcess();
  } else if (targetId === 'process-export-btn') {
    ctx.exportDestinationModal.open();
  } else if (targetId === 'process-model-name') {
    ctx.modelConfigModal.open('general');
  } else if (
    targetId === 'process-param-set' ||
    targetId === 'process-complexity' ||
    targetId === 'process-dsp-algo'
  ) {
    ctx.modelConfigModal.open('articulation');
  } else if (targetId === 'process-cover-box') {
    ctx.aiCoverModal.open();
  } else if (targetId === 'nav-ai-status-pill') {
    ctx.settingsModal.open('copilot');
  } else if (targetId === 'nav-bank-btn') {
    ctx.bankDrawer.toggle();
  } else if (targetId === 'zone-inspector-loop-btn' || targetId === 'inspector-loop-btn') {
    ctx.openLoopEditor();
  } else if (targetId === 'zone-inspector-chop-btn') {
    void ctx.openAudioChopper();
  } else if (targetId === 'zone-inspector-record-btn') {
    ctx.audioRecorderModal.open();
  } else if (targetId === 'zone-inspector-mw-btn') {
    ctx.inspector.openDrawer();
  } else if (targetId === 'zone-inspector-split-btn') {
    const splitBtn = document.querySelector<HTMLElement>('#btn-split-zone');
    splitBtn?.click();
  } else if (targetId === 'nav-spectral-btn') {
    ctx.toggleSpectralPanel();
  } else if (targetId === 'nav-theme-btn') {
    const themeBtn = document.querySelector<HTMLElement>('#nav-btn-theme');
    themeBtn?.click();
  } else if (targetId === 'nav-settings-btn') {
    ctx.settingsModal.open('general');
  } else if (targetId === 'btn-auto-repair') {
    ctx.core.autoRepairCoverage();
    ctx.session = ctx.core.getSession()!;
    ctx.refreshUI();
  } else {
    const el = document.querySelector<HTMLElement>(`[data-ai-target="${CSS.escape(targetId)}"]`);
    if (el && typeof el.click === 'function') {
      el.click();
    }
  }
}
