// ─────────────────────────────────────────────────────────
// MenuActions — atajos con Ctrl/Cmd
// ─────────────────────────────────────────────────────────

import type { MenuActionOps, MenuContext } from './menuTypes.ts';

export function handleModifierShortcuts(
  e: KeyboardEvent,
  ctx: MenuContext,
  ops: MenuActionOps,
  isInput: boolean,
  overlayOpen: boolean
): void {
  const key = e.key.toLowerCase();
  if (key === 's') {
    if (overlayOpen) return;
    e.preventDefault();
    if (e.shiftKey) {
      void ops.saveSessionAs();
    } else {
      void ops.saveSession();
    }
    return;
  }
  if (isInput || overlayOpen) return;

  if (key === 'z' && !e.shiftKey) {
    e.preventDefault();
    ops.performUndo();
    return;
  }
  if (key === 'y' || (key === 'z' && e.shiftKey)) {
    e.preventDefault();
    ops.performRedo();
    return;
  }

  if (key === 'o') {
    e.preventDefault();
    ctx.imports.triggerOpenSession();
  } else if (key === 'i') {
    e.preventDefault();
    if (ctx.openUniversalImportModal) {
      ctx.openUniversalImportModal();
    } else {
      ctx.imports.triggerAudioImport('samples');
    }
  } else if (key === 'n') {
    e.preventDefault();
    ctx.imports.triggerAudioImport('by-name');
  } else if (key === 'p' || key === 'enter') {
    e.preventDefault();
    void ctx.handleStartProcess();
  } else if (key === 'b') {
    e.preventDefault();
    if (e.shiftKey) {
      ctx.openBatchModal?.();
    } else {
      void ctx.core.loadBank().then((bank) => {
        ctx.shell.getBank().setBank(bank, ctx.session?.processConfig.modelNumber ?? null);
        ctx.shell.getBank().toggle();
      });
    }
  } else if (key === 'l') {
    e.preventDefault();
    ctx.shell.getTelemetry().toggle();
  } else if (key === 'm') {
    e.preventDefault();
    if (ctx.openModelConfig) {
      ctx.openModelConfig('general');
    } else {
      ctx.shell.getInspector().toggleDrawer();
    }
  } else if (key === 'j') {
    e.preventDefault();
    ctx.shell.getInspector().toggleDrawer();
  } else if (key === 'e') {
    e.preventDefault();
    if (e.shiftKey) {
      ctx.openRawSamplerExport?.();
    } else {
      ctx.toggleSpectralPanel();
    }
  } else if (key === 't') {
    e.preventDefault();
    if (e.shiftKey) {
      void ops.exportModelAs();
    } else {
      void ops.exportModel();
    }
  } else if (key === 'x' && e.shiftKey) {
    e.preventDefault();
    ctx.openExportDestinationModal?.();
  } else if (key === 'w' && e.shiftKey) {
    e.preventDefault();
    ctx.openMusicianWizard?.();
  } else if (key === 'k') {
    e.preventDefault();
    ctx.shell.getCopilot?.()?.toggle();
  } else if (key === ',' || key === ';') {
    e.preventDefault();
    ctx.openSettingsModal?.('general');
  }
}
