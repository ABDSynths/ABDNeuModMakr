// ─────────────────────────────────────────────────────────
// MenuActions — atajos de navegación y edición de zonas
// ─────────────────────────────────────────────────────────

import type { MenuContext } from './menuTypes.ts';
import {
  addEmptyExtendedRegion,
  addZoneSplittingAt,
  removableExtendedRegionId,
  removableZoneId,
  removeExtendedRegion,
  removeSelectedZone,
} from './zoneEditOps.ts';

export function handleNavigationShortcuts(
  e: KeyboardEvent,
  ctx: MenuContext,
  isInput: boolean
): void {
  if (e.key === 'F1') {
    e.preventDefault();
    if (ctx.shell.getCopilot) {
      ctx.shell.getCopilot()?.toggle();
    } else {
      ctx.shell.getNavbar().showDocModal('manual');
    }
    return;
  }

  if (isInput) return;

  if (e.key === 'Insert') {
    e.preventDefault();
    if (ctx.session?.processConfig.workingMode === 'extended') {
      void addEmptyExtendedRegion(
        ctx,
        (reg) =>
          `Added empty Extended Region [${reg.id}]: Keys ${reg.lowKey}..${reg.highKey}, Vel ${reg.lowVel}..${reg.highVel}`
      );
      return;
    }
    const active = ctx.getActiveZone();
    if (active) {
      void addZoneSplittingAt(ctx, active.rootKey, (rootKey) => `Split zone at MIDI ${rootKey}`);
    }
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (ctx.session?.processConfig.workingMode === 'extended') {
      const regId = removableExtendedRegionId(ctx);
      if (regId) {
        e.preventDefault();
        void removeExtendedRegion(ctx, regId, () => `Removed selected Extended Region via keyboard shortcut.`);
      }
      return;
    }
    if (removableZoneId(ctx)) {
      e.preventDefault();
      void removeSelectedZone(ctx, () => `Removed selected zone via keyboard shortcut.`);
    }
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (!ctx.session || ctx.session.zones.length <= 1) return;
    e.preventDefault();
    const currIdx = ctx.getActiveZoneIndex();
    const delta = e.key === 'ArrowLeft' ? -1 : 1;
    const nextIdx = (currIdx + delta + ctx.session.zones.length) % ctx.session.zones.length;
    const nextZone = ctx.session.zones[nextIdx];
    if (nextZone) {
      ctx.selectedZoneId = nextZone.id;
      ctx.refresh();
    }
  } else if (e.key === ' ') {
    e.preventDefault();
    const rt = ctx.core.getRealtimeSpectrum();
    if (rt.isPlaying) {
      ctx.core.stopAudition();
    } else {
      const active = ctx.getActiveZone();
      if (active) {
        const kbMode = ctx.shell.getSpectralView().getKeyboardMode();
        void ctx.core.auditionZoneComparison(active.id, kbMode);
        ctx.shell.getSpectralView().notifyPlaybackStarted();
      }
    }
  }
}
