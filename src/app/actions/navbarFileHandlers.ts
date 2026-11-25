// ─────────────────────────────────────────────────────────
// MenuActions — handlers de navbar: sesión, importación y exportación
// ─────────────────────────────────────────────────────────

import { confirmDialog, toast } from '../../ui/notify';
import { pwaManager } from '../pwa';
import type { MenuActionOps, MenuContext, NavbarHandlers } from './menuTypes.ts';

/**
 * `satisfies Partial<NavbarHandlers>` rechaza claves desconocidas y valores mal
 * tipados sin repetir la lista de claves; la completitud la exige
 * `buildNavbarHandlers`, cuyo retorno es `NavbarHandlers`.
 */
export function buildFileHandlers(ctx: MenuContext, ops: MenuActionOps) {
  return {
    onNewSession: async () => {
      if (ctx.session?.dirty) {
        const ok = await confirmDialog(
          'You have unsaved changes in the current session. Do you want to discard them and create a new session?',
          { confirmLabel: 'Create New Session', cancelLabel: 'Cancel', danger: true }
        );
        if (!ok) return;
      }
      ctx.session = await ctx.core.newSession('Init Model');
      ctx.selectedZoneId = ctx.session.zones[0]?.id || null;
      ctx.shell.getTelemetry().addLog('Created new session: Init Model');
      ctx.refresh();
    },
    onOpenSession: () => ctx.imports.triggerOpenSession(),
    onSaveSession: () => void ops.saveSession(),
    onSaveSessionAs: () => void ops.saveSessionAs(),
    onSaveToAxionikDb: () => void ops.saveToAxionikDb(),
    onSaveToAxionikDbAs: () => void ops.saveToAxionikDbAs(),
    onUniversalSmartImport: () => {
      if (ctx.openUniversalImportModal) {
        ctx.openUniversalImportModal();
      } else {
        ctx.imports.triggerAudioImport('samples');
      }
    },
    onImportSamples: () => ctx.imports.triggerAudioImport('samples'),
    onImportSampler: () => ctx.imports.triggerSamplerImport?.(),
    onImportFolder: () => ctx.imports.triggerFolderImport(),
    onImportByName: () => ctx.imports.triggerAudioImport('by-name'),
    onImportModelFolder: () => ctx.imports.triggerModelFolderImport(),
    onConfigureNeuronDbFolder: () => ctx.imports.triggerConfigureNeuronDbFolder(),
    onImportModel: () => ctx.imports.triggerModelImport(),
    onOpenExportDestination: () => ctx.openExportDestinationModal?.(),
    onExportModel: () => void ops.exportModel(),
    onExportModelAs: () => void ops.exportModelAs(),
    onExportSampler: () => ctx.openRawSamplerExport?.(),
    onInstallPwa: async () => {
      if (pwaManager.getIsStandalone()) {
        toast('NEURON MODELmaker is already running as a standalone desktop app.', 'info');
        return;
      }
      if (pwaManager.canInstall()) {
        const installed = await pwaManager.triggerInstall();
        if (installed) {
          toast('NEURON MODELmaker installed on desktop!', 'success');
          ctx.shell.getTelemetry().addLog('Installed as desktop PWA.');
        }
      } else {
        toast(
          'To install on your desktop, use the Install icon in your browser address bar or menu.',
          'info'
        );
      }
    },
    onExportZoneAiff: () => ops.exportZoneAiff(),
  } satisfies Partial<NavbarHandlers>;
}
