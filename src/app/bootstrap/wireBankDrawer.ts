// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — TelemetryDrawer & BankDrawer Wiring
// ─────────────────────────────────────────────────────────

import { bridgeClient } from '../../core/bridge/BridgeClient';
import { consumeMigrationNotes } from '../../core/sessionSchema.ts';
import { BankDrawer } from '../../ui/BankDrawer';
import { withLoading } from '../../ui/LoadingModal';
import { TelemetryDrawer } from '../../ui/TelemetryDrawer';
import { confirmDialog, toast } from '../../ui/notify';
import type { AppContext } from './appContext';
import { buildBankAxionikHandlers } from './wireBankAxionik';

export function createTelemetryDrawer(ctx: AppContext, mount: HTMLElement): TelemetryDrawer {
  const telemetryDrawer = new TelemetryDrawer(mount, () => {
    ctx.session = ctx.core.autoRepairCoverage();
    ctx.selectedZoneId = ctx.session.zones[0]?.id || null;
    telemetryDrawer.addLog('Auto-repaired MIDI 0..127 zone coverage.');
    ctx.refreshUI();
  });

  // Fase 44.1.2: drain one-shot migration notes stored during core.init()
  for (const n of consumeMigrationNotes()) {
    const msg =
      n === 'ai-stages-6-8-defaulted'
        ? 'Sesión migrada: etapas IA 6/7/8 a DSP por defecto (la sesión guardada no las traía).'
        : 'Sesión migrada: superficie unificada por defecto (la sesión guardada no la traía).';
    telemetryDrawer.addLog(msg);
    toast(msg, 'info');
  }

  return telemetryDrawer;
}

export function createBankDrawer(ctx: AppContext, mount: HTMLElement): BankDrawer {
  return new BankDrawer(
    mount,
    {
      ...buildBankAxionikHandlers(ctx),
      onSelectModel: async (slot) => {
        if (ctx.session?.dirty) {
          const proceed = await confirmDialog(
            `Loading Model #${slot} replaces the current session (unsaved changes will be kept in Undo history).`,
            { confirmLabel: 'Load model', cancelLabel: 'Cancel' }
          );
          if (!proceed) return;
        }
        try {
          await withLoading(
            'LOADING MODEL...',
            `Loading model #${String(slot).padStart(3, '0')} from bank...`,
            async () => {
              ctx.session = await ctx.core.loadBankModel(slot);
              ctx.selectedZoneId = ctx.session.zones[0]?.id ?? null;
              const errors = ctx.core.validateCoverage();
              ctx.processPanel.setConfig(ctx.session.processConfig, {
                errors,
                zones: ctx.session.zones,
              });
              ctx.navbar.updateSession(ctx.session, errors, bridgeClient.isConnected());
              ctx.bankDrawer.setSelectedSlot(slot);
              ctx.telemetryDrawer.addLog(
                `Loaded Model #${String(slot).padStart(3, '0')} '${ctx.session.name}' from bank (${ctx.session.zones.length} zone(s)).`
              );
              toast(`Loaded Model #${slot} '${ctx.session.name}'`, 'success');
              ctx.bankDrawer.close();
              ctx.refreshUI();
            }
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          ctx.telemetryDrawer.addLog(`Load model #${slot} failed: ${msg}`);
          toast(`Failed to load Model #${slot}: ${msg}`, 'error');
        }
      },
      onExportModel: async (slot) => {
        await ctx.core.exportModel(
          slot,
          `NeuronModel_${String(slot).padStart(3, '0')}.zip`
        );
        ctx.telemetryDrawer.addLog(`Exported Time Capsule #${String(slot).padStart(3, '0')} (.zip)`);
      },
      onClearModels: async () => {
        await ctx.core.clearGeneratedModels();
        const bank = await ctx.core.loadBank();
        ctx.bankDrawer.setBank(bank, ctx.session?.processConfig.modelNumber ?? null);
        ctx.telemetryDrawer.addLog('Cleared all generated models from session bank.');
      },
      onConfigureNeuronDbFolder: () => ctx.imports.triggerConfigureNeuronDbFolder(),
      onRequestLibrary: () => ctx.imports.getLibraryEntries(),
      onRefreshLibrary: () => ctx.imports.refreshNeuronDbFolder(),
      onPickLibrary: (slot) => ctx.imports.pickLibraryModel(slot),
    },
    { visibleTabs: ['models', 'library', 'axionik'] }
  );
}
