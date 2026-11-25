// P0.5 (PORT-1) Boot Resilience, Safe Storage & Hung IndexedDB Suite
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BridgeClient } from '../src/core/bridge/BridgeClient.ts';
import { evaluateConfigHealth } from '../src/core/configHealth.ts';
import { persistSessionToLocalStorage, restoreSessionFromLocalStorage } from '../src/core/sessionPersistence.ts';
import { isStorageWritable, safeStorageGet, safeStorageRemove, safeStorageSet } from '../src/core/storage/safeStorage.ts';
import { renderBootRecoveryBanner, type BootRecoveryButton, type BootRecoveryContainer } from '../src/ui/bootRecovery.ts';
import { runCheck2IndexedDbResilience } from './suites/p0/idbResilience.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function restoreGlobal(key: 'localStorage' | 'sessionStorage' | 'indexedDB', prev?: PropertyDescriptor): void {
  if (prev) Object.defineProperty(globalThis, key, prev);
  else delete (globalThis as Record<string, unknown>)[key];
}

function makeMemoryStorage(seed: Record<string, string> = {}): { storage: Storage; data: Record<string, string> } {
  const data: Record<string, string> = { ...seed };
  const storage = {
    get length() { return Object.keys(data).length; },
    clear: () => { for (const k of Object.keys(data)) delete data[k]; },
    key: (i: number) => Object.keys(data)[i] ?? null,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => { data[k] = String(v); },
    removeItem: (k: string) => { delete data[k]; },
  } as Storage;
  return { storage, data };
}

function setBothStorage(localDesc: PropertyDescriptor, sessionDesc = localDesc): void {
  Object.defineProperty(globalThis, 'localStorage', localDesc);
  Object.defineProperty(globalThis, 'sessionStorage', sessionDesc);
}

function runCheck1SafeStorageAndBootCalls(): void {
  const prevLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  try {
    setBothStorage({ configurable: true, value: makeMemoryStorage().storage }, { configurable: true, value: makeMemoryStorage().storage });
    assert.equal(safeStorageSet('k1', 'v1') && safeStorageGet('k1') === 'v1' && isStorageWritable('local'), true);
    assert.equal(safeStorageRemove('k1') && safeStorageGet('k1') === null, true);

    const broken: Storage = {
      get length() { return 0; },
      clear: () => { throw new Error('SecurityError'); },
      key: () => null,
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    };
    setBothStorage({ configurable: true, value: broken });
    assert.equal(safeStorageGet('k1'), null);
    assert.equal(safeStorageSet('k1', 'v1') || safeStorageRemove('k1') || isStorageWritable('local'), false);

    setBothStorage({ configurable: true, get(): Storage { throw new Error('SecurityError'); } });
    assert.equal(safeStorageGet('k1'), null);
    assert.equal(safeStorageSet('k1', 'v1') || safeStorageRemove('k1') || isStorageWritable('session'), false);
    assert.ok(new BridgeClient().getUrl().startsWith('http'));
    assert.equal(evaluateConfigHealth().items.find((i) => i.id === 'local_storage')?.isConfigured, false);
    assert.equal(restoreSessionFromLocalStorage(), null);
    persistSessionToLocalStorage(null);
  } finally {
    restoreGlobal('localStorage', prevLocal);
    restoreGlobal('sessionStorage', prevSession);
  }
  console.log('  [OK] P0.5.1 safeStorage & boot modules survive blocked methods and hostile getters');
}

function runCheck3BootRecoveryBanner(): void {
  const prevLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevErr = console.error;
  try {
    const { storage, data } = makeMemoryStorage({ abd_neumodmakr_session_v1: '{"id":"stale"}' });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    let logged = false;
    console.error = () => { logged = true; };

    const handlers = new Map<string, () => void>();
    const container: BootRecoveryContainer = {
      innerHTML: '',
      querySelector: (sel: string): BootRecoveryButton | null => ({
        addEventListener: (_t: string, cb: () => void) => { handlers.set(sel, cb); },
      }),
    };
    let reloads = 0;
    const shown = renderBootRecoveryBanner(new Error('<img src=x onerror=alert(1)>'), {
      container,
      onReload: () => { reloads++; },
    });
    assert.equal(shown && logged, true);
    assert.ok(container.innerHTML.includes('role="alert"') && container.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.equal(container.innerHTML.includes('<img src=x'), false);

    handlers.get('#btn-boot-retry')?.();
    assert.equal(reloads, 1);
    assert.equal(data['abd_neumodmakr_session_v1'], '{"id":"stale"}');
    handlers.get('#btn-boot-reset')?.();
    assert.equal(reloads, 2);
    assert.equal('abd_neumodmakr_session_v1' in data, false);

    const colorRe = /#[0-9a-f]{3,8}\b|rgba?\(/i;
    assert.equal(colorRe.test(readFileSync(path.join(REPO_ROOT, 'src/ui/bootRecovery.ts'), 'utf8')), false);
    assert.equal(colorRe.test(readFileSync(path.join(REPO_ROOT, 'src/styles/21-boot-recovery.css'), 'utf8')), false);
  } finally {
    console.error = prevErr;
    restoreGlobal('localStorage', prevLocal);
  }
  console.log('  [OK] P0.5.3 renderBootRecoveryBanner escapes XSS, resets cache and uses tokens only');
}

function runCheck4StaticContract(): void {
  const migrated = [
    'src/main.ts', 'src/ui/ProcessPanel.ts', 'src/core/configHealth.ts', 'src/core/bridge/BridgeClient.ts',
    'src/ui/BatchProcessorModal.ts', 'src/ui/ConfigHealthModal.ts', 'src/core/sessionPersistence.ts',
    'src/core/bankService.ts', 'src/ui/settings/tabGeneral.ts', 'src/ui/batch/batchEvents.ts',
    'src/core/bank/bankAxionikDb.ts', 'src/core/bank/bankSublibraries.ts',
  ];
  for (const rel of migrated) {
    const raw = readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    assert.equal(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem|clear)\b/.test(code), false, rel);
    assert.equal(/\btypeof\s+(localStorage|sessionStorage)\b/.test(code), false, rel);
  }
  const mainSrc = readFileSync(path.join(REPO_ROOT, 'src/main.ts'), 'utf8');
  assert.ok(mainSrc.includes('renderBootRecoveryBanner(') && !mainSrc.includes('.catch(console.error)'));
  const storeSrc = [
    'src/core/storage/NeuronAssetStore.ts',
    'src/core/storage/neuronAsset/idb.ts',
    'src/core/storage/neuronAsset/types.ts',
  ].map((rel) => readFileSync(path.join(REPO_ROOT, rel), 'utf8')).join('\n');
  assert.ok(storeSrc.includes('req.onblocked') && storeSrc.includes('DEFAULT_IDB_OPEN_TIMEOUT_MS'));
  for (const rel of [
    'src/core/storage/safeStorage.ts', 'src/ui/bootRecovery.ts', 'src/styles/21-boot-recovery.css',
    'tests/p0_boot_resilience.test.ts', 'tests/suites/p0/idbResilience.ts', 'src/core/sessionPersistence.ts',
    'src/core/bank/bankSublibraries.ts', 'src/style.css', 'tests/run_all.ts',
  ]) {
    const lines = readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(lines < 200, `${rel} exceeded 200 lines (${lines})`);
  }
  console.log('  [OK] P0.5.4 Zero raw boot storage calls & all new/small files < 200 lines');
}

async function main(): Promise<void> {
  console.log('=== P0.5 Boot Resilience & Safe Storage Suite ===');
  runCheck1SafeStorageAndBootCalls();
  await runCheck2IndexedDbResilience();
  runCheck3BootRecoveryBanner();
  runCheck4StaticContract();
  console.log('=== ALL P0.5 BOOT RESILIENCE CHECKS PASSED ===');
}

await main();
