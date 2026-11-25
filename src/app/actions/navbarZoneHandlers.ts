// ─────────────────────────────────────────────────────────
// MenuActions — handlers de navbar: zonas, undo/redo y proceso
// ─────────────────────────────────────────────────────────

import type { Session } from '../../core';
import type { MenuActionOps, MenuContext, NavbarHandlers } from './menuTypes.ts';
import {
  addEmptyExtendedRegion,
  addZoneSplittingAt,
  removableExtendedRegionId,
  removeExtendedRegion,
  removeSelectedZone,
} from './zoneEditOps.ts';

/**
 * `satisfies Partial<NavbarHandlers>` rechaza claves desconocidas y valores mal
 * tipados sin repetir la lista de claves; la completitud la exige
 * `buildNavbarHandlers`, cuyo retorno es `NavbarHandlers`.
 */
export function buildZoneHandlers(ctx: MenuContext, ops: MenuActionOps) {
  /** Reseteos de cobertura: adoptan la sesion nueva, seleccionan la primera zona y anuncian. */
  const applyZoneReset = (session: Session, message: string): void => {
    ctx.session = session;
    ctx.selectedZoneId = session.zones[0]?.id || null;
    ctx.shell.getTelemetry().addLog(message);
    ctx.refresh();
  };
  return {
    onUndo: () => ops.performUndo(),
    onRedo: () => ops.performRedo(),
    onAddZone: async () => {
      if (ctx.session?.processConfig.workingMode === 'extended') {
        await addEmptyExtendedRegion(
          ctx,
          (reg) =>
            `Added empty Extended Region [${reg.id}]: Keys ${reg.lowKey}..${reg.highKey} (Root ${reg.rootKey}), Vel ${reg.lowVel}..${reg.highVel}`
        );
        return;
      }
      const active = ctx.getActiveZone();
      const root = active ? active.rootKey : 60;
      await addZoneSplittingAt(ctx, root, (rootKey) => `Added zone splitting at MIDI ${rootKey}`);
    },
    onRemoveZone: async () => {
      if (ctx.session?.processConfig.workingMode === 'extended') {
        const regId = removableExtendedRegionId(ctx);
        if (regId) await removeExtendedRegion(ctx, regId, (id) => `Removed Extended Region [${id}].`);
        return;
      }
      await removeSelectedZone(ctx, () => 'Removed zone. Contiguous boundaries preserved.');
    },
    onClearZones: () => applyZoneReset(ctx.core.resetZonesToSingle(), 'Reset keyboard to full 0..127 single zone.'),
    onAutoRepairCoverage: () => applyZoneReset(ctx.core.autoRepairCoverage(), 'Auto-repaired MIDI 0..127 zone coverage and root keys.'),
    onStartProcess: () => ctx.handleStartProcess(),
    onValidateCoverage: () => {
      const errs = ctx.core.validateCoverage();
      if (errs.length === 0) {
        ctx.shell.getTelemetry().addLog('Validation OK: Full continuous MIDI 0..127 coverage verified with no gaps.');
      } else {
        ctx.shell.getTelemetry().addLog(`Coverage errors detected (${errs.length}): ${errs.join(' | ')}`);
      }
      ctx.shell.getBank().close();
      ctx.shell.getTelemetry().open();
    },
    onSetTargetFormat: (format) => {
      ctx.session = ctx.core.updateProcessConfig({ targetFormat: format });
      ctx.shell.getTelemetry().addLog(`Target output profile set to: ${format}`);
      ctx.refresh();
    },
    onSetWorkingMode: (mode) => {
      ctx.session = ctx.core.updateProcessConfig({ workingMode: mode });
      ctx.shell.getTelemetry().addLog(`Working creation mode set to: ${mode}`);
      ctx.refresh();
    },
    onToggleZoneDrawer: () => ctx.shell.getInspector().toggleDrawer(),
    onToggleSpectral: () => ctx.toggleSpectralPanel(),
    onToggleBank: async () => {
      const bank = await ctx.core.loadBank();
      ctx.shell.getBank().setBank(bank, ctx.session?.processConfig.modelNumber ?? null);
      const willOpen = !ctx.shell.getBank().isVisible();
      ctx.shell.getBank().toggle();
      // Right-side drawers share one fixed slot: surfacing Bank hides
      // Telemetry so the two never stack and mask each other.
      if (willOpen) ctx.shell.getTelemetry().close();
    },
  } satisfies Partial<NavbarHandlers>;
}
