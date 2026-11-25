// Interno de P0.5: resiliencia de IndexedDB sin relojes de pared.
import assert from 'node:assert/strict';
import { NeuronAssetStore } from '../../../src/core/storage/NeuronAssetStore.ts';

function restoreGlobal(key: 'indexedDB', prev?: PropertyDescriptor): void {
  if (prev) Object.defineProperty(globalThis, key, prev);
  else delete (globalThis as Record<string, unknown>)[key];
}

interface FakeTimer {
  id: number;
  ms: number;
  fired: boolean;
  cleared: boolean;
  run: () => void;
}

/**
 * Temporizadores manuales: la suite decide cuándo vence cada plazo, así que el
 * veredicto no depende de que la máquina despierte a tiempo. `at(ms)` permite
 * afirmar que el plazo se armó con el retardo pedido y si llegó a dispararse o
 * lo canceló antes el camino que debía ganar.
 */
function useFakeTimers(): {
  fire: (ms: number) => void;
  at: (ms: number) => { fired: boolean; cleared: boolean };
  restore: () => void;
} {
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  const timers: FakeTimer[] = [];
  let nextId = 1;
  globalThis.setTimeout = ((cb: () => void, ms = 0) => {
    const timer: FakeTimer = { id: nextId++, ms, fired: false, cleared: false, run: () => { timer.fired = true; cb(); } };
    timers.push(timer);
    return timer.id as unknown as ReturnType<typeof setTimeout>;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((id: number) => {
    const timer = timers.find((t) => t.id === id);
    if (timer) timer.cleared = true;
  }) as unknown as typeof clearTimeout;
  return {
    fire: (ms) => {
      for (const timer of timers.filter((t) => t.ms === ms && !t.fired && !t.cleared)) timer.run();
    },
    at: (ms) => {
      const timer = timers.find((t) => t.ms === ms);
      assert.ok(timer, `no timer armed at ${ms} ms`);
      return { fired: timer.fired, cleared: timer.cleared };
    },
    restore: () => {
      globalThis.setTimeout = realSet;
      globalThis.clearTimeout = realClear;
    },
  };
}

export async function runCheck2IndexedDbResilience(): Promise<void> {
  const prevIdb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  const setIdb = (desc: PropertyDescriptor): void => { Object.defineProperty(globalThis, 'indexedDB', desc); };
  const clock = useFakeTimers();
  try {
    setIdb({ configurable: true, get() { throw new Error('SecurityError: IDB disabled'); } });
    const s1 = new NeuronAssetStore({ openTimeoutMs: 40 });
    assert.equal(s1.isIndexedDbAvailable(), false);
    await s1.hydrateFromIndexedDb();
    assert.equal(s1.getDiagnostics().backend, 'memory-fallback');

    let blockedReq: Record<string, unknown> = {};
    setIdb({
      configurable: true,
      value: {
        open() {
          const req: Record<string, unknown> = {};
          blockedReq = req;
          setTimeout(() => { if (typeof req['onblocked'] === 'function') (req['onblocked'] as () => void)(); }, 5);
          return req;
        },
      },
    });
    const s2 = new NeuronAssetStore({ openTimeoutMs: 500 });
    const opening = s2.hydrateFromIndexedDb();
    assert.equal(typeof blockedReq['onblocked'], 'function');
    clock.fire(5); // onblocked resuelve antes de que venza el plazo
    await opening;
    // El plazo de 500 ms se armó pero se canceló: resolvió onblocked, no el reloj.
    assert.deepEqual(clock.at(500), { fired: false, cleared: true });
    assert.equal(s2.getDiagnostics().backend, 'memory-fallback');

    let hungReq: Record<string, unknown> = {};
    setIdb({ configurable: true, value: { open: () => (hungReq = {}) } });
    const s3 = new NeuronAssetStore({ openTimeoutMs: 40 });
    const hydration = s3.hydrateFromIndexedDb();
    // Sin disparar el plazo sigue pendiente: el timeout es quien la desbloquea.
    assert.equal(await Promise.race([hydration.then(() => 'settled'), Promise.resolve('pending')]), 'pending');
    assert.deepEqual(clock.at(40), { fired: false, cleared: false });
    clock.fire(40);
    await hydration;
    assert.equal(s3.getDiagnostics().backend, 'memory-fallback');
    let closedLate = false;
    hungReq['result'] = { close() { closedLate = true; } };
    (hungReq['onsuccess'] as () => void)();
    assert.equal(closedLate, true);
  } finally {
    clock.restore();
    restoreGlobal('indexedDB', prevIdb);
  }
  console.log('  [OK] P0.5.2 NeuronAssetStore degrades cleanly on hostile IDB, onblocked and timeout');
}
