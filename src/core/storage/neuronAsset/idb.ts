// ─────────────────────────────────────────────────────────
// NeuronAssetStore — apertura y primitivas IndexedDB
// ─────────────────────────────────────────────────────────

import type { NeuronAssetStoreState } from './state.ts';
import {
  DB_NAME,
  DB_VERSION,
  STORE_CAPSULES,
  STORE_ENHANCED,
  STORE_LEGACY,
  STORE_RAW,
} from './types.ts';

export function isIndexedDbAvailable(): boolean {
  try {
    const target = globalThis as Record<string, unknown>;
    const idb = target['indexedDB'];
    return Boolean(
      idb &&
        typeof idb === 'object' &&
        typeof (idb as IDBFactory).open === 'function'
    );
  } catch {
    return false;
  }
}

export function openDatabase(
  state: NeuronAssetStoreState
): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }
  if (state.dbPromise) {
    return state.dbPromise;
  }
  state.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (db: IDBDatabase | null): void => {
      if (settled) return;
      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      resolve(db);
    };

    try {
      const idb = (globalThis as Record<string, unknown>)['indexedDB'] as IDBFactory;
      const req = idb.open(DB_NAME, DB_VERSION);
      timer = setTimeout(() => {
        state.idbDegraded = true;
        finish(null);
      }, state.openTimeoutMs);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_RAW)) {
          db.createObjectStore(STORE_RAW);
        }
        if (!db.objectStoreNames.contains(STORE_LEGACY)) {
          db.createObjectStore(STORE_LEGACY);
        }
        if (!db.objectStoreNames.contains(STORE_ENHANCED)) {
          db.createObjectStore(STORE_ENHANCED);
        }
        if (!db.objectStoreNames.contains(STORE_CAPSULES)) {
          db.createObjectStore(STORE_CAPSULES);
        }
      };
      req.onsuccess = () => {
        if (settled) {
          try {
            req.result?.close();
          } catch {
            // ignore late handle close errors
          }
          return;
        }
        finish(req.result);
      };
      req.onerror = () => {
        state.idbDegraded = true;
        finish(null);
      };
      req.onblocked = () => {
        state.idbDegraded = true;
        finish(null);
      };
    } catch {
      state.idbDegraded = true;
      finish(null);
    }
  });
  return state.dbPromise;
}

export async function putIdb(
  state: NeuronAssetStoreState,
  storeName: string,
  key: IDBValidKey,
  value: unknown
): Promise<void> {
  const db = await openDatabase(state);
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearIdbStore(
  state: NeuronAssetStoreState,
  storeName: string
): Promise<void> {
  const db = await openDatabase(state);
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function readAllEntries<K extends IDBValidKey, V>(
  db: IDBDatabase,
  storeName: string
): Promise<Array<{ key: K; value: V }>> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.openCursor();
      const out: Array<{ key: K; value: V }> = [];
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          out.push({ key: cursor.key as K, value: cursor.value as V });
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve(out);
      tx.onabort = () => resolve(out);
    } catch {
      resolve([]);
    }
  });
}
