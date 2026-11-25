// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Safe Web Storage Helpers (P0.5 / PORT-1)
//
// Guards all localStorage / sessionStorage reads, writes and
// removals against SecurityError (blocked third-party storage,
// private/sandboxed WebViews), QuotaExceededError, and hostile
// global property getters.
// ─────────────────────────────────────────────────────────

export type StorageScope = 'local' | 'session';

function resolveStorage(scope: StorageScope): Storage | null {
  try {
    const target = globalThis as Record<string, unknown>;
    const raw = scope === 'local' ? target['localStorage'] : target['sessionStorage'];
    if (
      raw &&
      typeof raw === 'object' &&
      typeof (raw as Storage).getItem === 'function' &&
      typeof (raw as Storage).setItem === 'function' &&
      typeof (raw as Storage).removeItem === 'function'
    ) {
      return raw as Storage;
    }
    return null;
  } catch {
    return null;
  }
}

export function safeStorageGet(key: string, scope: StorageScope = 'local'): string | null {
  try {
    const storage = resolveStorage(scope);
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeStorageSet(
  key: string,
  value: string,
  scope: StorageScope = 'local'
): boolean {
  try {
    const storage = resolveStorage(scope);
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(key: string, scope: StorageScope = 'local'): boolean {
  try {
    const storage = resolveStorage(scope);
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function isStorageWritable(
  scope: StorageScope = 'local',
  probeKey = '__nmm_storage_probe__'
): boolean {
  if (!safeStorageSet(probeKey, '1', scope)) return false;
  safeStorageRemove(probeKey, scope);
  return true;
}
