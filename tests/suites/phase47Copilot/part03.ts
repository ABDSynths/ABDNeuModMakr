// ── phase47Copilot / part03 — anti-alucinaciones en CopilotOrchestrator ──

import { strict as assert } from 'node:assert';
import {
  CopilotOrchestrator,
  type CopilotToolSpec,
} from '../../../vendor/@abdsynths/shared/Code/AiCore/CopilotOrchestrator.ts';
import { LocalLlmClient } from '../../../vendor/@abdsynths/shared/Code/AiCore/LocalLlmClient.ts';
import { CloudByokClient as SharedCloudByokClient } from '../../../vendor/@abdsynths/shared/Code/AiCore/CloudByokClient.ts';
import { MemoryStorage, test } from './kit.ts';

export async function runPart03(): Promise<void> {
  await test('Test 3 — Anti-Hallucination validation in CopilotOrchestrator', async () => {
    const origLocal = globalThis.localStorage;
    const mockLocal = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mockLocal, configurable: true });

    try {
      const localClient = new LocalLlmClient();
      const cloudClient = new SharedCloudByokClient();
      const orchestrator = new CopilotOrchestrator(localClient, cloudClient);

      const setModelConfigTool: CopilotToolSpec = {
        name: 'setModelConfig',
        description: 'Update model parameters',
        params: {
          parameterSet: {
            type: 'number',
            required: false,
            description: '0..9',
            min: 0,
            max: 9,
          },
          complexity: {
            type: 'number',
            required: false,
            description: '1..10',
            min: 1,
            max: 10,
          },
        },
        execute: async () => ({ ok: true, summary: 'Config updated' }),
      };

      orchestrator.registerTool(setModelConfigTool);

      // 1. Tool execution: Invented tool 'applyEightBandEq'
      const unknownResult = await orchestrator.executeApprovedAction({
        id: 'act-unknown',
        tool: 'applyEightBandEq',
        args: {},
        label: 'Equalize',
        previewDiff: '',
        readOnlyNavigation: false,
        destructive: false,
      });
      assert.strictEqual(unknownResult.ok, false);
      assert.match(unknownResult.summary, /desconocida|applyEightBandEq/i);

      // 2. Argument validation: Out of bounds arguments (parameterSet: 42, complexity: 99)
      const outOfBoundsValidation = orchestrator.validateToolArguments(setModelConfigTool, {
        parameterSet: 42,
        complexity: 99,
      });
      assert.strictEqual(outOfBoundsValidation.valid, false);
      assert.match(outOfBoundsValidation.error || '', /max|parameterSet/i);

      // 3. Valid arguments pass validation
      const validValidation = orchestrator.validateToolArguments(setModelConfigTool, {
        parameterSet: 3,
        complexity: 7,
      });
      assert.strictEqual(validValidation.valid, true);
      assert.strictEqual(validValidation.sanitizedArgs.parameterSet, 3);
      assert.strictEqual(validValidation.sanitizedArgs.complexity, 7);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true });
    }
  });
}
