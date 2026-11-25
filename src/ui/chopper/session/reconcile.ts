// ─────────────────────────────────────────────────────────
// AudioChopperModal — session/reconcile (Fase 42.5)
// Decide si recalcular cortes automaticos o preservar los manuales.
// ─────────────────────────────────────────────────────────

import type { ChopperContext } from '../types.ts';
import { confirmDialog, toast } from '../../notify.ts';

export async function reconcileSlicesAfterAudioClean(ctx: ChopperContext, actionLabel: string): Promise<void> {
    if (!ctx.hasManualCuts()) {
      ctx.recomputeSlices(true);
      ctx.render();
      toast(`${actionLabel} (cortes automáticos recalculados sobre el audio limpio).`, 'success');
      return;
    }

    if (ctx.state.manualCutsPolicy === 'discard') {
      ctx.state.manualCutFrames.clear();
      ctx.state.manualSilenceRanges = [];
      ctx.recomputeSlices(true);
      ctx.render();
      toast(`${actionLabel} (cortes recalculados automáticamente).`, 'success');
      return;
    }

    if (ctx.state.manualCutsPolicy === 'keep') {
      ctx.recomputeSlices(false);
      ctx.render();
      toast(`${actionLabel} (cortes manuales preservados).`, 'success');
      return;
    }

    const recalculateAuto = await confirmDialog(
      `La limpieza o mejora cambió la señal de audio y tienes ${ctx.state.manualCutFrames.size} corte(s) manual(es).\n\n¿Recalcular cortes automáticamente sobre el audio limpio (descartando ediciones manuales) o conservar tus marcas manuales?`,
      {
        title: 'La limpieza cambió el audio — ¿Recalcular cortes?',
        confirmLabel: 'Recalcular cortes (Auto)',
        cancelLabel: 'Conservar cortes manuales',
      }
    );

    if (recalculateAuto) {
      ctx.state.manualCutFrames.clear();
      ctx.state.manualSilenceRanges = [];
      ctx.recomputeSlices(true);
      ctx.render();
      toast(`${actionLabel} (cortes recalculados sobre el audio limpio).`, 'success');
    } else {
      ctx.recomputeSlices(false);
      ctx.render();
      toast(`${actionLabel} (cortes manuales conservados).`, 'info');
    }
  }
