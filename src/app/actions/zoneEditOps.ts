// ─────────────────────────────────────────────────────────
// MenuActions — alta y baja de zonas y regiones ampliadas
//
// Las ramas `extended`/`zone` de los atajos (Insert/Delete) y de la navbar
// (onAddZone/onRemoveZone) hacían la misma secuencia: mutar el core, adoptar la
// sesión nueva, mover la selección, anunciar y refrescar. Vive aquí una sola
// vez; cada llamante aporta su propio texto de log (los textos visibles no
// cambian) y decide si espera la promesa o la descarta.
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion, Zone } from '../../core/types.ts';
import type { MenuContext } from './menuTypes.ts';

/** Región ampliada seleccionada, si se puede borrar (hay más de una). */
export function removableExtendedRegionId(ctx: MenuContext): string | null {
  const regionId = ctx.shell.getInspector()?.getSelectedRegionId?.();
  if (!regionId || ctx.core.getExtendedRegions().length <= 1) return null;
  return regionId;
}

/** Zona seleccionada, si se puede borrar (queda más de una). */
export function removableZoneId(ctx: MenuContext): string | null {
  const { selectedZoneId, session } = ctx;
  if (!selectedZoneId || !session || session.zones.length <= 1) return null;
  return selectedZoneId;
}

/** Añade una región vacía anclada en la región seleccionada del inspector. */
export async function addEmptyExtendedRegion(
  ctx: MenuContext,
  formatLog: (region: ExtendedRegion) => string
): Promise<ExtendedRegion> {
  const anchorId = ctx.shell.getInspector()?.getSelectedRegionId?.() ?? undefined;
  const region = await ctx.core.addExtendedRegion(undefined, anchorId);
  ctx.session = ctx.core.getSession()!;
  ctx.shell.getInspector()?.setSelectedRegionId?.(region.id);
  ctx.shell.getTelemetry().addLog(formatLog(region));
  ctx.refresh();
  return region;
}

/** Borra la región indicada y anuncia su id. */
export async function removeExtendedRegion(
  ctx: MenuContext,
  regionId: string,
  formatLog: (regionId: string) => string
): Promise<void> {
  await ctx.core.removeExtendedRegion(regionId);
  ctx.session = ctx.core.getSession()!;
  ctx.shell.getInspector()?.setSelectedRegionId?.(null);
  ctx.shell.getTelemetry().addLog(formatLog(regionId));
  ctx.refresh();
}

/** Añade una zona partiendo en `rootKey` y la deja seleccionada. */
export async function addZoneSplittingAt(
  ctx: MenuContext,
  rootKey: number,
  formatLog: (rootKey: number) => string
): Promise<Zone> {
  const zone = await ctx.core.addZone(rootKey);
  ctx.session = ctx.core.getSession()!;
  ctx.selectedZoneId = zone.id;
  ctx.shell.getTelemetry().addLog(formatLog(rootKey));
  ctx.refresh();
  return zone;
}

/** Borra la zona seleccionada y selecciona la primera restante. */
export async function removeSelectedZone(
  ctx: MenuContext,
  formatLog: (zoneId: string) => string
): Promise<boolean> {
  const zoneId = removableZoneId(ctx);
  if (!zoneId) return false;
  await ctx.core.removeZone(zoneId);
  ctx.session = ctx.core.getSession()!;
  ctx.selectedZoneId = ctx.session.zones[0]?.id || null;
  ctx.shell.getTelemetry().addLog(formatLog(zoneId));
  ctx.refresh();
  return true;
}
