import type { InspectorContext } from './types.ts';
import { drawDrawerPreviewWaveform } from './drawerStateOps.ts';
import { buildDrawerHtml } from './drawerRenderTemplate.ts';
export function renderDrawer(ui: InspectorContext): void {
  ui.destroyZoneKnobs();
  if (!ui.state.drawerElement || !ui.state.currentZone) return;
  ui.state.drawerElement.innerHTML = buildDrawerHtml(ui);
  ui.bindDrawerEvents();
  requestAnimationFrame(() => drawDrawerPreviewWaveform(ui));
}
