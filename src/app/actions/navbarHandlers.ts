// ─────────────────────────────────────────────────────────
// MenuActions — composición de los handlers de navbar
//
// Cada dominio devuelve el `Pick<NavbarHandlers, ...>` de sus propias claves,
// así que el spread compuesto se comprueba contra el contrato completo: si un
// handler obligatorio se queda sin bloque, el compilador lo nombra. Sin casting.
// ─────────────────────────────────────────────────────────

import type { MenuActionOps, MenuContext, NavbarHandlers } from './menuTypes.ts';
import { buildFileHandlers } from './navbarFileHandlers.ts';
import { buildViewHandlers } from './navbarViewHandlers.ts';
import { buildZoneHandlers } from './navbarZoneHandlers.ts';

export function buildNavbarHandlers(ctx: MenuContext, ops: MenuActionOps): NavbarHandlers {
  return {
    ...buildFileHandlers(ctx, ops),
    ...buildZoneHandlers(ctx, ops),
    ...buildViewHandlers(ctx),
  };
}
