// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — BankDrawer AxionikDB & Sublibrary Handlers
// ─────────────────────────────────────────────────────────

import { bridgeClient } from '../../core/bridge/BridgeClient';
import { createUniqueModelSlug } from '../../core/modelSlug';
import { safeStorageGet } from '../../core/storage/safeStorage';
import type { BankDrawerHandlers } from '../../ui/BankDrawer';
import { withLoading } from '../../ui/LoadingModal';
import { confirmDialog, promptDialog, toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export type BankAxionikHandlers = Omit<
  Partial<BankDrawerHandlers>,
  'onSelectModel' | 'onExportModel'
>;

export function buildBankAxionikHandlers(ctx: AppContext): BankAxionikHandlers {
  return {
    onRequestAxionik: () => ctx.axionikModels,
    onConfigureAxionikDbFolder: () => {
      ctx.settingsModal.open('general');
    },
    onRefreshAxionik: async () => {
      await ctx.refreshAxionikModels();
      return ctx.axionikModels.length;
    },
    onPickAxionik: async (slug: string) => {
      const item = ctx.axionikModels.find((m) => m.slug === slug);
      if (!item) {
        ctx.telemetryDrawer.addLog(`AxionikDB load failed: model "${slug}" not found in catalog.`);
        toast(`Model "${slug}" not found in AxionikDB catalog.`, 'error');
        return;
      }
      if (!bridgeClient.isConnected()) {
        ctx.telemetryDrawer.addLog(`AxionikDB load blocked (${slug}): Companion Bridge is offline.`);
        toast('Companion Bridge is offline. Start bridge/server.py to load models from AxionikDB.', 'error');
        return;
      }
      if (ctx.session?.dirty) {
        const proceed = await confirmDialog(
          `Loading model "${item.name || slug}" replaces the current session (unsaved changes will be kept in Undo history).`,
          { confirmLabel: 'Load Model', cancelLabel: 'Cancel' }
        );
        if (!proceed) return;
      }
      const libPath = safeStorageGet('abd_axionikdb_path')?.trim() || '';
      if (!libPath) {
        toast('Configure AxionikDB folder in Settings -> General first.', 'warning');
        ctx.settingsModal?.open('general');
        return;
      }
      try {
        await withLoading(
          'LOADING AXIONIKDB MODEL...',
          `Reading "${item.name || slug}" from AxionikDB...`,
          async () => {
            const { session, model, filesLoaded } = await ctx.core.loadAxionikModel({
              libraryPath: libPath,
              slug,
              sublibrary: item.sublibrary || 'Default',
              displayName: item.name,
            });
            ctx.session = session;
            ctx.selectedZoneId = session.zones[0]?.id ?? null;
            const errors = ctx.core.validateCoverage();
            ctx.processPanel.setConfig(session.processConfig, {
              errors,
              zones: session.zones,
            });
            ctx.navbar.updateSession(session, errors, bridgeClient.isConnected());
            ctx.bankDrawer.setSelectedSlot(model.slot);
            ctx.telemetryDrawer.addLog(
              `Loaded "${session.name}" (${slug}) from AxionikDB (${filesLoaded} file(s), ${session.zones.length} zone(s)).`
            );
            toast(`Loaded "${session.name}" from AxionikDB`, 'success');
            ctx.bankDrawer.close();
            ctx.refreshUI();
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.telemetryDrawer.addLog(`Error loading AxionikDB model "${slug}": ${msg}`);
        toast(`Error loading model from AxionikDB: ${msg}`, 'error');
      }
    },
    onDuplicateAxionik: async (slug: string) => {
      const item = ctx.axionikModels.find((m) => m.slug === slug);
      const curName = item?.name || slug;
      const entered = await promptDialog(`Copy name for "${curName}":`, `${curName} (Copy)`, {
        title: 'Duplicate Model in AxionikDB',
        confirmLabel: 'Duplicate',
        cancelLabel: 'Cancel',
      });
      if (!entered || !entered.trim()) return;
      const cleanNewName = entered.trim();
      const existingSlugs = ctx.axionikModels.map((m) => m.slug);
      const newSlug = createUniqueModelSlug(cleanNewName, existingSlugs);
      const libPath = safeStorageGet('abd_axionikdb_path')?.trim() || '';
      if (!libPath) {
        toast('Configure AxionikDB folder in Settings -> General first.', 'warning');
        ctx.settingsModal?.open('general');
        return;
      }
      try {
        await bridgeClient.duplicateAxionikModel(libPath, slug, newSlug, cleanNewName);
        toast(`Modelo duplicado en AxionikDB: ${newSlug}`, 'success');
        ctx.telemetryDrawer.addLog(`Duplicado modelo AxionikDB "${slug}" -> "${newSlug}" ("${cleanNewName}")`);
        await ctx.refreshAxionikModels();
        ctx.bankDrawer.refreshBank();
      } catch (err) {
        toast(`Error al duplicar modelo: ${String(err)}`, 'error');
      }
    },
    onRequestSublibraries: () => ctx.sublibraries,
    onCreateSublibrary: async (name: string) => {
      await ctx.core.createSublibrary(name);
      await ctx.refreshAxionikModels();
      ctx.bankDrawer.refreshBank();
    },
    onDeleteSublibrary: async (name: string) => {
      await ctx.core.deleteSublibrary(name);
      await ctx.refreshAxionikModels();
      ctx.bankDrawer.refreshBank();
    },
    onMoveAxionikModel: async (slug: string, targetSublibrary: string) => {
      await ctx.core.moveModelToSublibrary(slug, targetSublibrary);
      await ctx.refreshAxionikModels();
      ctx.bankDrawer.refreshBank();
    },
    onReorderSublibrary: async (sublibrary: string, orderedSlugs: string[]) => {
      await ctx.core.reorderModelsInSublibrary(sublibrary, orderedSlugs);
      await ctx.refreshAxionikModels();
      ctx.bankDrawer.refreshBank();
    },
  };
}
