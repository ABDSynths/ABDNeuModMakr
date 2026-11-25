// ─────────────────────────────────────────────────────────
// MenuActions — sesión: guardar, guardar como y preflight de exportación
// ─────────────────────────────────────────────────────────

import type { Session } from '../../core';
import { sanitizeFileName } from '../../core/pathUtils.ts';
import { downloadBytes } from '../../ui/download.ts';
import { confirmDialog, promptDialog } from '../../ui/notify';
import type { MenuContext } from './menuTypes.ts';

/** Persiste en localStorage y descarga el `.nmsession.json`; devuelve el nombre del fichero. */
async function saveAndDownload(ctx: MenuContext, session: Session): Promise<string> {
  await ctx.core.saveSession(session);
  const fileName = `${sanitizeFileName(session.name, 'session')}.nmsession.json`;
  downloadBytes(ctx.core.exportSessionJson(), fileName, 'application/json');
  return fileName;
}

export async function saveSession(ctx: MenuContext): Promise<void> {
  const session = ctx.session;
  if (!session) return;
  const fileName = await saveAndDownload(ctx, session);
  ctx.shell.getTelemetry().addLog(
    `Session "${session.name}" saved to localStorage and downloaded as ${fileName}`
  );
}

export async function saveSessionAs(ctx: MenuContext): Promise<void> {
  const session = ctx.session;
  if (!session) return;
  const currentName = session.name || 'NewModel';
  const entered = await promptDialog('Enter session name:', currentName, {
    title: 'Save Session As',
    confirmLabel: 'Save',
  });
  if (entered === null) return;
  const newName = entered.trim() || currentName;
  session.name = newName;
  session.processConfig.modelName = newName;
  const fileName = await saveAndDownload(ctx, session);
  ctx.shell.getTelemetry().addLog(`Session renamed to "${newName}" and saved as ${fileName}`);
  ctx.refresh();
}

export async function checkExportPreflight(ctx: MenuContext): Promise<boolean> {
  if (!ctx.session) return false;
  const targetFormat = ctx.session.processConfig.targetFormat ?? 'dual';
  if (targetFormat === 'modern-neural') return true;

  const issues: string[] = [];
  const cfg = ctx.session.processConfig;
  const activeName = cfg.expandedName || cfg.modelName;

  // Check Hartmann 11-char name constraint
  if (activeName.length > 11) {
    issues.push(
      `Model name "${activeName}" exceeds classic 11-character hardware limit. It will be clamped to "${activeName.slice(0, 11)}".`
    );
  }

  // Check velocity layer constraints (>2 layers)
  if (cfg.workingMode === 'extended' && ctx.session.extendedRegions) {
    const regions = ctx.session.extendedRegions;
    const keyLayerCount = new Map<number, number>();
    for (const r of regions) {
      for (let k = r.lowKey; k <= r.highKey; k++) {
        keyLayerCount.set(k, (keyLayerCount.get(k) ?? 0) + 1);
      }
    }
    const maxLayers = Math.max(0, ...Array.from(keyLayerCount.values()));
    if (maxLayers > 2) {
      issues.push(
        `Model contains up to ${maxLayers} velocity layers on some keys. Classic Hartmann (.model) format strictly supports 2 velocity layers (Low/High). Regions will be projected into 2 layers using acoustic gain compensation.`
      );
    }
  }

  // Check zone count constraint (>128 zones)
  if (ctx.session.zones.length > 128) {
    issues.push(
      `Model has ${ctx.session.zones.length} zones. Classic hardware strictly supports up to 128 keyboard zones.`
    );
  }

  if (issues.length > 0) {
    const msg =
      `Revisión antes de exportar (Preflight) — Qué voy a cambiar:\n\n` +
      issues.map((it, i) => `${i + 1}. ${it}`).join('\n\n') +
      `\n\nEl compilador aplicará estos ajustes automáticamente a los límites del hardware.\n\n¿Deseas continuar con la exportación o volver para ajustar el modelo?`;
    const ok = await confirmDialog(
      msg,
      {
        confirmLabel: 'Continuar',
        cancelLabel: 'Ajustar',
      }
    );
    return ok;
  }

  return true;
}
