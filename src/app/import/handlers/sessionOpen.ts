// ─────────────────────────────────────────────────────────
// Import handlers — apertura de sesiones .json (oleada 2X)
// ─────────────────────────────────────────────────────────

import { consumeMigrationNotes } from '../../../core/sessionSchema.ts';
import { confirmDialog, toast } from '../../../ui/notify';
import type { ImportContext } from './types.ts';

export function triggerOpenSession(ctx: ImportContext): void {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,.nmsession.json';
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    if (ctx.session?.dirty) {
      const ok = await confirmDialog(
        'You have unsaved changes in the current session. Do you want to discard them and open another session?',
        { confirmLabel: 'Open Session', cancelLabel: 'Cancel', danger: true }
      );
      if (!ok) return;
    }
    try {
      const text = await f.text();
      ctx.session = await ctx.core.loadSessionFromJson(text);
      ctx.selectedZoneId = ctx.session.zones[0]?.id || null;
      ctx.log(`Loaded session "${ctx.session.name}" from ${f.name}`);
      // Fase 44.1.2: avisar UNA vez si la sesión migró con defaults.
      for (const n of consumeMigrationNotes()) {
        const msg =
          n === 'ai-stages-6-8-defaulted'
            ? 'Sesión migrada: etapas IA 6/7/8 a DSP por defecto (la sesión no las traía).'
            : 'Sesión migrada: superficie unificada por defecto (la sesión no la traía).';
        ctx.log(msg);
        toast(msg, 'info');
      }
      ctx.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      ctx.log(`Open session error: ${msg}`);
      toast(`Failed to load session JSON: ${msg}`, 'error');
    }
  });
  fileInput.click();
}
