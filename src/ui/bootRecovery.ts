// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fatal Boot Error Recovery UI (P0.5 / PORT-1)
//
// Renders a visible recovery screen inside `#app` instead of leaving
// a blank canvas if synchronous or asynchronous startup fails.
// Zero hardcoded colors (CSS tokens only) and zero emojis.
// ─────────────────────────────────────────────────────────

import { escHtml } from './escape.ts';
import { ICONS } from './icons.ts';
import { safeStorageRemove } from '../core/storage/safeStorage.ts';

export const RECOVERABLE_LOCAL_KEYS: readonly string[] = [
  'abd_neumodmakr_session_v1',
  'abd_neumodmakr_bank_v1',
  'abd_neumodmakr_sublibraries_v1',
  'nmm_theme_family',
  'nmm_theme_mode',
  'neumodmakr_config_health_on_boot',
];

export const RECOVERABLE_SESSION_KEYS: readonly string[] = [
  'neumodmakr_boot_health_shown',
];

export interface BootRecoveryButton {
  addEventListener(type: string, listener: () => void): void;
}

export interface BootRecoveryContainer {
  innerHTML: string;
  querySelector(selector: string): BootRecoveryButton | null;
}

export interface BootRecoveryOptions {
  container?: HTMLElement | BootRecoveryContainer | null;
  onReload?: () => void;
}

export function formatBootErrorMessage(err: unknown): string {
  let raw = 'Unknown startup failure';
  if (err instanceof Error) {
    raw = err.message || err.name || raw;
  } else if (typeof err === 'string') {
    raw = err;
  } else if (err !== null && err !== undefined) {
    try {
      raw = String(err);
    } catch {
      raw = 'Unserializable startup error';
    }
  }
  const clean = raw.trim() || 'Unknown startup failure';
  return clean.length > 500 ? `${clean.slice(0, 497)}...` : clean;
}

export function clearRecoverableBootState(): void {
  for (const key of RECOVERABLE_LOCAL_KEYS) {
    safeStorageRemove(key, 'local');
  }
  for (const key of RECOVERABLE_SESSION_KEYS) {
    safeStorageRemove(key, 'session');
  }
}

export function renderBootRecoveryBanner(
  err: unknown,
  options: BootRecoveryOptions = {}
): boolean {
  console.error('[ABDNeuModMakr] Fatal boot error:', err);

  const container: BootRecoveryContainer | null =
    options.container ??
    (typeof document !== 'undefined'
      ? document.querySelector<HTMLElement>('#app') ?? document.body
      : null);

  if (!container) return false;

  if (
    typeof document !== 'undefined' &&
    document.documentElement &&
    !document.documentElement.getAttribute('data-theme')
  ) {
    document.documentElement.setAttribute('data-theme', 'neuron-dark');
  }

  const detail = formatBootErrorMessage(err);
  container.innerHTML = `
    <section class="boot-recovery-screen" role="alert" aria-live="assertive">
      <div class="boot-recovery-card">
        <div class="boot-recovery-header">
          <span class="boot-recovery-icon" aria-hidden="true">${ICONS.alert}</span>
          <h1 class="boot-recovery-title">ABDNeuModMakr failed to start</h1>
        </div>
        <p class="boot-recovery-desc">
          Startup could not finish cleanly. This is usually caused by restricted browser
          storage, a blocked IndexedDB handle in another tab, or corrupted local session state.
        </p>
        <pre class="boot-recovery-detail">${escHtml(detail)}</pre>
        <div class="boot-recovery-actions">
          <button type="button" class="btn btn-outline" id="btn-boot-retry">
            ${ICONS.refresh} Reload Application
          </button>
          <button type="button" class="btn btn-primary" id="btn-boot-reset">
            ${ICONS.trash} Clear Local Cache &amp; Reload
          </button>
        </div>
      </div>
    </section>
  `;

  const triggerReload =
    options.onReload ??
    (() => {
      if (typeof window !== 'undefined' && window.location) {
        window.location.reload();
      }
    });

  container.querySelector('#btn-boot-retry')?.addEventListener('click', () => {
    triggerReload();
  });

  container.querySelector('#btn-boot-reset')?.addEventListener('click', () => {
    clearRecoverableBootState();
    triggerReload();
  });

  return true;
}
