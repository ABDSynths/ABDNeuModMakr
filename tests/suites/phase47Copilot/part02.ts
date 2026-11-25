// ── phase47Copilot / part02 — Cloud BYOK storageScope y migración legacy ──

import { strict as assert } from 'node:assert';
import { CloudByokClient } from '../../../src/core/ai/CloudByokClient.ts';
import { MemoryStorage, test } from './kit.ts';

export async function runPart02(): Promise<void> {
  await test('Test 2 — CloudByokClient storageScope (session vs local) & Legacy Migration', () => {
    const origLocal = globalThis.localStorage;
    const origSession = globalThis.sessionStorage;

    const mockLocal = new MemoryStorage();
    const mockSession = new MemoryStorage();

    Object.defineProperty(globalThis, 'localStorage', { value: mockLocal, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: mockSession, configurable: true });

    try {
      // 1. Test legacy migration from 'neumodmakr_byok_config' to 'abdsynths.ai.byok.v1'
      const legacyConfig = {
        enabled: true,
        provider: 'openrouter',
        anthropicKey: 'sk-ant-test-12345',
        openaiKey: '',
        openrouterApiKey: 'sk-or-test-67890',
        geminiApiKey: '',
      };
      mockLocal.setItem('neumodmakr_byok_config', JSON.stringify(legacyConfig));

      const client = new CloudByokClient();
      const loaded = client.loadFromStorage();

      assert.strictEqual(loaded.openrouterApiKey, 'sk-or-test-67890');
      // Verify migrated into new key
      const newStored = mockLocal.getItem('abdsynths.ai.byok.v1');
      assert.ok(newStored !== null, 'Should have written migrated config into abdsynths.ai.byok.v1');

      // 2. Test switching storageScope to 'session'
      client.saveConfig({
        ...loaded,
        storageScope: 'session',
        openaiApiKey: 'sk-proj-session-key',
      });

      // LocalStorage should be cleaned of secrets
      assert.strictEqual(mockLocal.getItem('abdsynths.ai.byok.v1'), null);

      // SessionStorage should hold the keys
      const sessionAfter = JSON.parse(mockSession.getItem('abdsynths.ai.byok.v1') || '{}');
      assert.strictEqual(sessionAfter.openaiApiKey, 'sk-proj-session-key');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true });
      Object.defineProperty(globalThis, 'sessionStorage', { value: origSession, configurable: true });
    }
  });
}
