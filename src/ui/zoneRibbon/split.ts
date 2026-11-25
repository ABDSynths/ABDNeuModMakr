// ─────────────────────────────────────────────────────────
// Zone ribbon — division de una zona en la tecla del puntero
// ─────────────────────────────────────────────────────────

import type { Zone } from '../../core/types';

export function splitZoneAtMouse(
  el: HTMLElement,
  zoneId: string,
  e: MouseEvent,
  zones: readonly Zone[],
  onSplit: (zoneId: string, splitKey: number) => void
): void {
  const zone = zones.find((z) => z.id === zoneId);
  if (!zone || zone.highKey <= zone.lowKey) return;
  const rect = el.getBoundingClientRect();
  const ratio = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
  const span = zone.highKey - zone.lowKey + 1;
  const splitKey = Math.max(
    zone.lowKey + 1,
    Math.min(zone.highKey, zone.lowKey + Math.round(ratio * span))
  );
  onSplit(zoneId, splitKey);
}
