// ── phase47Copilot / part06 — privacidad cloud (anonimización de metadatos) ──

import { strict as assert } from 'node:assert';
import { CopilotOrchestrator } from '../../../vendor/@abdsynths/shared/Code/AiCore/CopilotOrchestrator.ts';
import { LocalLlmClient } from '../../../vendor/@abdsynths/shared/Code/AiCore/LocalLlmClient.ts';
import { CloudByokClient as SharedCloudByokClient } from '../../../vendor/@abdsynths/shared/Code/AiCore/CloudByokClient.ts';
import { test } from './kit.ts';

export async function runPart06(): Promise<void> {
  await test('Test 6 — Cloud Metadata Anonymization (sanitizes local file paths)', () => {
    const rawContext: Record<string, unknown> = {
      modelName: 'TopSecretClientProject',
      zones: [
        {
          id: 'z-secret',
          name: 'C:\\Users\\ajaba\\Samples\\SecretClient_Piano_C3.wav',
          lowKey: 0,
          highKey: 127,
          rootKey: 60,
          samplePath: 'C:\\Users\\ajaba\\Samples\\SecretClient_Piano_C3.wav',
        },
      ],
      systemSummary: 'Client workstation D:\\desarrollos\\ABDSynths\\secret_session.nmd',
      userDir: '/Users/ajaba/Projects/Audio/master.wav',
      linuxDir: '/home/ajaba/records/take1.wav',
    };

    const client = new SharedCloudByokClient();
    // Test anonymizeMetadata if exposed, or through orchestrator
    const localClient = new LocalLlmClient();
    const orchestrator = new CopilotOrchestrator(localClient, client);

    const anonymized = (orchestrator as any).anonymizeMetadata(rawContext);
    const jsonString = JSON.stringify(anonymized);

    assert.ok(
      !jsonString.includes('C:\\Users\\ajaba'),
      'Must sanitize Windows absolute user home path'
    );
    assert.ok(
      !jsonString.includes('/Users/ajaba'),
      'Must sanitize macOS user directory path'
    );
    assert.ok(
      !jsonString.includes('/home/ajaba'),
      'Must sanitize Linux user directory path'
    );
  });
}
