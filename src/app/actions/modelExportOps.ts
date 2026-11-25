// ─────────────────────────────────────────────────────────
// MenuActions — exportación de modelo, Time Capsule y zona AIFF
// ─────────────────────────────────────────────────────────

import { promptDialog, toast } from '../../ui/notify.ts';
import { checkExportPreflight } from './sessionFileOps.ts';
import type { MenuContext } from './menuTypes.ts';

const padSlot = (slot: number): string => String(slot).padStart(3, '0');
const safeToken = (value: string): string => value.replace(/[^A-Za-z0-9_-]/g, '_');

/**
 * Preflight común: null si no hay sesión o el usuario cancela la exportación.
 * `baseName` es el nombre de paquete por defecto (`NeuronModel_003_Name`).
 */
async function beginExport(
  ctx: MenuContext
): Promise<{ slot: number; modelName: string; baseName: string } | null> {
  if (!ctx.session) return null;
  if (!(await checkExportPreflight(ctx))) {
    ctx.shell.getTelemetry().addLog('Export cancelled by user during hardware compatibility preflight.');
    return null;
  }
  const { modelNumber: slot, modelName } = ctx.session.processConfig;
  return { slot, modelName, baseName: `NeuronModel_${padSlot(slot)}_${safeToken(modelName)}` };
}

export async function exportModel(ctx: MenuContext): Promise<void> {
  const target = await beginExport(ctx);
  if (!target) return;
  const { slot, modelName, baseName } = target;
  await ctx.core.exportModel(slot, `${baseName}.zip`);
  ctx.shell.getTelemetry().addLog(
    `Exported Time Capsule #${padSlot(slot)} (${modelName}) as .zip`
  );
}

export async function exportModelAs(ctx: MenuContext): Promise<void> {
  const target = await beginExport(ctx);
  if (!target) return;
  const { slot, baseName } = target;
  const entered = await promptDialog('Enter Time Capsule filename (without .zip):', baseName, {
    title: 'Export Time Capsule',
    confirmLabel: 'Export',
  });
  if (entered === null) return;
  const customName = safeToken(entered.trim().replace(/\.zip$/i, '')) || baseName;
  await ctx.core.exportModel(slot, `${customName}.zip`);
  ctx.shell.getTelemetry().addLog(
    `Exported Time Capsule #${padSlot(slot)} as ${customName}.zip`
  );
}

export function exportZoneAiff(ctx: MenuContext): void {
  const active = ctx.getActiveZone();
  if (!active) {
    toast('No active zone selected to export.', 'warning');
    return;
  }
  try {
    const { filename, bytes } = ctx.core.exportZoneAsAiff(active.id);
    ctx.shell.getTelemetry().addLog(
      `Exported canonical 44.1 kHz 16-bit Mono AIFF: ${filename} (${bytes.byteLength} bytes)`
    );
    toast(`Exported sample: ${filename}`, 'success');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.shell.getTelemetry().addLog(`AIFF export error: ${msg}`);
    toast(`AIFF export error: ${msg}`, 'error');
  }
}
