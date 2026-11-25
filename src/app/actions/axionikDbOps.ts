// ─────────────────────────────────────────────────────────
// MenuActions — guardado en AxionikDB
// ─────────────────────────────────────────────────────────

import { promptDialog, toast } from '../../ui/notify';
import type { MenuContext } from './menuTypes.ts';

export async function saveToAxionikDb(ctx: MenuContext): Promise<void> {
  if (!ctx.session) return;
  try {
    const res = await ctx.core.saveToAxionikDb();
    const destination = res.isBridge ? `AxionikDB local (${res.path})` : 'downloaded .axmodel.zip package';
    ctx.shell.getTelemetry().addLog(
      `Saved to AxionikDB: slug "${res.slug}" (${res.count} file(s) in ${destination}).`
    );
    toast(`Saved to AxionikDB: ${res.slug}`, 'success');
    ctx.refresh();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.shell.getTelemetry().addLog(`Error saving to AxionikDB: ${msg}`);
    toast(`AxionikDB error: ${msg}`, 'error');
  }
}

export async function saveToAxionikDbAs(ctx: MenuContext): Promise<void> {
  if (!ctx.session) return;
  const currentName = ctx.session.name || 'New Model';
  const entered = await promptDialog('Model name in AxionikDB:', currentName, {
    title: 'Save to AxionikDB As',
    confirmLabel: 'Save',
  });
  if (entered === null) return;
  const newName = entered.trim() || currentName;
  try {
    const res = await ctx.core.saveToAxionikDb({ customName: newName, saveAs: true });
    const destination = res.isBridge ? `AxionikDB local (${res.path})` : 'downloaded .axmodel.zip package';
    ctx.shell.getTelemetry().addLog(
      `Duplicated / Saved as in AxionikDB: "${newName}" [slug: ${res.slug}] (${destination}).`
    );
    toast(`Saved to AxionikDB as: ${res.slug}`, 'success');
    ctx.refresh();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.shell.getTelemetry().addLog(`Error saving as in AxionikDB: ${msg}`);
    toast(`AxionikDB error: ${msg}`, 'error');
  }
}
