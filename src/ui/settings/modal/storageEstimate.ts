// ─────────────────────────────────────────────────────────
// SettingsModal — estimacion de almacenamiento del navegador
// ─────────────────────────────────────────────────────────

export interface StorageEstimateView {
  usage: number;
  quota: number;
  percent: number;
}

/** `null` si el navegador no expone `navigator.storage.estimate()`. */
export async function readStorageEstimate(): Promise<StorageEstimateView | null> {
  if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.estimate !== 'function') {
    return null;
  }
  try {
    const est = await navigator.storage.estimate();
    const usage = est.usage ?? 0;
    const quota = est.quota ?? 1;
    return { usage, quota, percent: Math.min(100, Math.round((usage / quota) * 100)) };
  } catch {
    return null;
  }
}
