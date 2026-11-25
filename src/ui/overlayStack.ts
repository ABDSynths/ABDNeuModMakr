// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Escape Overlay Stack & Visibility
// Single LIFO Escape dispatcher and canonical open-overlay
// detector used by both modal focus traps and global shortcuts.
// ─────────────────────────────────────────────────────────

export type OverlayStackToken = symbol;

export interface OverlayStackEntry {
  onEscape: () => void;
  isBlockingModal?: boolean;
  element?: HTMLElement | null;
}

interface InternalOverlayEntry extends OverlayStackEntry {
  token: OverlayStackToken;
}

interface KeyboardTargetLike {
  tagName?: unknown;
  isContentEditable?: unknown;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

const OPEN_OVERLAY_SELECTOR = [
  '.nmm-modal-backdrop:not(.is-hidden)',
  '.confirm-backdrop:not(.is-hidden)',
  '.loading-modal-backdrop:not(.is-hidden)',
  '.abd-about-backdrop.is-open',
  '.synth-about-backdrop.is-open',
  '[role="dialog"][aria-modal="true"]:not(.is-hidden)',
  '[role="alertdialog"][aria-modal="true"]:not(.is-hidden)',
].join(', ');

const HIDDEN_ANCESTOR_SELECTOR = '.is-hidden, [hidden], [inert], [aria-hidden="true"]';

const stack: InternalOverlayEntry[] = [];
let attached = false;

function handleDocumentEscape(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.defaultPrevented || stack.length === 0) return;
  const top = stack[stack.length - 1];
  e.preventDefault();
  e.stopPropagation();
  top.onEscape();
}

function syncListener(): void {
  if (typeof document === 'undefined') return;
  if (stack.length > 0 && !attached) {
    document.addEventListener('keydown', handleDocumentEscape);
    attached = true;
  } else if (stack.length === 0 && attached) {
    document.removeEventListener('keydown', handleDocumentEscape);
    attached = false;
  }
}

export function pushOverlayEscape(entry: OverlayStackEntry): OverlayStackToken {
  const token: OverlayStackToken = Symbol('overlay');
  stack.push({ ...entry, token });
  syncListener();
  return token;
}

export function removeOverlayEscape(token: OverlayStackToken | null | undefined): void {
  if (!token) return;
  const idx = stack.findIndex((item) => item.token === token);
  if (idx !== -1) {
    stack.splice(idx, 1);
    syncListener();
  }
}

export function getOverlayStackDepth(): number {
  return stack.length;
}

export function dispatchTopOverlayEscape(): boolean {
  if (stack.length === 0) return false;
  stack[stack.length - 1].onEscape();
  return true;
}

export function hasOpenOverlay(
  doc: Document | null | undefined = typeof document !== 'undefined' ? document : null
): boolean {
  if (stack.some((entry) => entry.isBlockingModal === true)) {
    return true;
  }
  if (!doc || typeof doc.querySelectorAll !== 'function') {
    return false;
  }
  const nodes = Array.from(doc.querySelectorAll<HTMLElement>(OPEN_OVERLAY_SELECTOR));
  return nodes.some((el) => {
    if (el.getAttribute?.('aria-hidden') === 'true') return false;
    if (el.classList?.contains('is-hidden')) return false;
    if (typeof el.closest === 'function' && el.closest(HIDDEN_ANCESTOR_SELECTOR)) {
      return false;
    }
    return true;
  });
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as KeyboardTargetLike;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    return true;
  }
  if (el.isContentEditable === true) {
    return true;
  }
  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce !== null && ce.toLowerCase() !== 'false') {
      return true;
    }
  }
  if (typeof el.closest === 'function') {
    return Boolean(el.closest('[contenteditable="true"], [contenteditable=""]'));
  }
  return false;
}

export function __resetOverlayStackForTests(): void {
  stack.length = 0;
  if (typeof document !== 'undefined' && attached) {
    document.removeEventListener('keydown', handleDocumentEscape);
  }
  attached = false;
}
