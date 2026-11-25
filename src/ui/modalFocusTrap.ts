// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Accessible Modal Keyboard Focus Trap
// Thin wrapper around the shared overlay focus contract
// (@abdsynths/shared/components / createOverlayFocus) paired
// with the LIFO Escape overlay stack (overlayStack.ts).
// ─────────────────────────────────────────────────────────

import { createOverlayFocus, focusableWithin } from '@abdsynths/shared/components';
import {
  pushOverlayEscape,
  removeOverlayEscape,
  type OverlayStackToken,
} from './overlayStack.ts';

export interface FocusTrapOptions {
  initialFocusSelector?: string;
  onEscape?: () => void;
}

export interface FocusTrap {
  activate: () => void;
  deactivate: () => void;
}

type ClosableDialogElement = HTMLElement & { close?: () => void };

const dataModalBodySelector = '.nmm-modal-body, .modal-body, [data-modal-body]';

export function createModalFocusTrap(
  modalElement: HTMLElement,
  options?: FocusTrapOptions
): FocusTrap {
  let isActive = false;
  let escapeToken: OverlayStackToken | null = null;

  const invokeEscape = (): void => {
    const onEscape = options?.onEscape;
    if (onEscape) {
      onEscape();
      return;
    }
    if (typeof modalElement.closest === 'function') {
      const dialog = modalElement.closest<ClosableDialogElement>(
        '[role="dialog"][aria-modal="true"]'
      );
      if (dialog && typeof dialog.close === 'function') {
        dialog.close();
      }
    }
  };

  const overlay = createOverlayFocus({
    root: modalElement,
    body: modalElement.querySelector<HTMLElement>(dataModalBodySelector) ?? modalElement,
    isClosed: () => !isActive,
    onEscape: undefined,
  });

  return {
    activate() {
      if (isActive) return;
      isActive = true;

      overlay.rememberTrigger();
      overlay.releaseInert();
      overlay.attach();
      escapeToken = pushOverlayEscape({
        onEscape: invokeEscape,
        isBlockingModal: true,
        element: modalElement,
      });

      requestAnimationFrame(() => {
        if (!isActive) return;

        if (options?.initialFocusSelector) {
          const target = modalElement.querySelector<HTMLElement>(options.initialFocusSelector);
          if (target && !target.hasAttribute('disabled')) {
            target.focus({ preventScroll: true });
            return;
          }
        }

        overlay.focusFirst();
      });
    },

    deactivate() {
      if (!isActive) return;
      isActive = false;

      removeOverlayEscape(escapeToken);
      escapeToken = null;
      overlay.detach();
      overlay.setInert();
      overlay.restoreFocus();
    },
  };
}

export { focusableWithin };
