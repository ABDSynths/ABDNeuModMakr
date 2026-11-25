// ─────────────────────────────────────────────────────────
// MenuActions — entry point de atajos de teclado
// ─────────────────────────────────────────────────────────

import { hasOpenOverlay, isEditableKeyboardTarget } from '../../ui/overlayStack.ts';
import type { MenuActionOps, MenuContext } from './menuTypes.ts';
import { handleModifierShortcuts } from './shortcutModifiers.ts';
import { handleNavigationShortcuts } from './shortcutNav.ts';

export function handleGlobalKeydown(
  ctx: MenuContext,
  ops: MenuActionOps,
  e: KeyboardEvent
): void {
  const isInput = isEditableKeyboardTarget(e.target);
  const overlayOpen = hasOpenOverlay();

  if (e.ctrlKey || e.metaKey) {
    handleModifierShortcuts(e, ctx, ops, isInput, overlayOpen);
    return;
  }

  if (overlayOpen) return;

  handleNavigationShortcuts(e, ctx, isInput);
}
