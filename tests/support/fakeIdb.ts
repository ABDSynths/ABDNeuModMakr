// ─────────────────────────────────────────────────────────
// Fake IndexedDB para tests: suficiente para open/upgrade,
// put, clear y openCursor de NeuronAssetStore.
// ─────────────────────────────────────────────────────────

type Row = Map<IDBValidKey, unknown>;

interface FakeRequest {
  result: unknown;
  onupgradeneeded?: () => void;
  onsuccess?: () => void;
  onerror?: () => void;
  onblocked?: () => void;
}

interface FakeTransaction {
  oncomplete?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  objectStore: (name: string) => FakeObjectStore;
}

interface FakeObjectStore {
  put: (value: unknown, key: IDBValidKey) => void;
  clear: () => void;
  openCursor: () => FakeRequest;
}

class FakeDatabase {
  readonly stores = new Map<string, Row>();
  readonly objectStoreNames = {
    contains: (name: string): boolean => this.stores.has(name),
  };

  createObjectStore(name: string): void {
    this.stores.set(name, new Map());
  }

  close(): void {
    // no-op: el handle falso no retiene recursos
  }

  transaction(name: string): FakeTransaction {
    const rows = this.stores.get(name) ?? new Map<IDBValidKey, unknown>();
    this.stores.set(name, rows);
    const tx: FakeTransaction = {
      objectStore: () => ({
        put: (value, key) => {
          rows.set(key, value);
          queueMicrotask(() => tx.oncomplete?.());
        },
        clear: () => {
          rows.clear();
          queueMicrotask(() => tx.oncomplete?.());
        },
        openCursor: () => {
          const req: FakeRequest = { result: null };
          const entries = [...rows.entries()];
          let index = 0;
          const step = (): void => {
            if (index >= entries.length) {
              req.result = null;
              req.onsuccess?.();
              return;
            }
            const [key, value] = entries[index++];
            req.result = { key, value, continue: () => queueMicrotask(step) };
            req.onsuccess?.();
          };
          queueMicrotask(step);
          return req;
        },
      }),
    };
    return tx;
  }
}

export interface FakeIdb {
  factory: IDBFactory;
  reset: () => void;
}

export function createFakeIdb(): FakeIdb {
  const databases = new Map<string, FakeDatabase>();
  const factory = {
    open(name: string): FakeRequest {
      const req: FakeRequest = { result: null };
      queueMicrotask(() => {
        let db = databases.get(name);
        const isNew = db === undefined;
        if (!db) {
          db = new FakeDatabase();
          databases.set(name, db);
        }
        req.result = db;
        if (isNew) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };
  return {
    factory: factory as unknown as IDBFactory,
    reset: () => databases.clear(),
  };
}
