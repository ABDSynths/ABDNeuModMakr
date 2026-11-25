// ─────────────────────────────────────────────────────────
// AudioChopperModal — modal/lifecycle
// Cierre del modal y enlace de los tres grupos de eventos.
// ─────────────────────────────────────────────────────────

import { unbindChopperKeyboard } from '../a11yKeyboard.ts';
import { bindChopperActionEvents } from '../actionEventOps.ts';
import { bindChopperDetectControlsEvents, bindChopperFileEvents } from '../bindEventsOps.ts';
import type { ChopperContext } from '../types.ts';

export function bindChopperEvents(ctx: ChopperContext): void {
  if (!ctx.state.backdropEl) return;
  bindChopperFileEvents(ctx);
  bindChopperDetectControlsEvents(ctx);
  bindChopperActionEvents(ctx);
}

export function closeChopper(ctx: ChopperContext): void {
  unbindChopperKeyboard(ctx);
  ctx.state.context.onStopAudition?.();
  ctx.closeContextMenu();
  ctx.closeConfirmModal(false);
  if (ctx.state.nestedTrap) {
    ctx.state.nestedTrap.deactivate();
    ctx.state.nestedTrap = null;
  }
  if (ctx.state.focusTrap) {
    ctx.state.focusTrap.deactivate();
    ctx.state.focusTrap = null;
  }
  if (ctx.state.backdropEl) {
    ctx.state.backdropEl.remove();
    ctx.state.backdropEl = null;
  }
  ctx.state.canvas = null;
  ctx.state.magnifierCanvas = null;
}
