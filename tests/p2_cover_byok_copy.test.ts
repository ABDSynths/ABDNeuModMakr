import assert from 'node:assert/strict';
import { byokStatusMessage } from '../src/ui/cover/providerKeyStatus.ts';

type Provider = Parameters<typeof byokStatusMessage>[0];

interface CopyCase {
  provider: Provider;
  ready: boolean;
  message: string;
}

/**
 * Copy exacto del modal original, transcrito de
 * `DOCS/I18N_STRING_INVENTORY.md` (filas 437-524). Replicate usa dos nombres
 * distintos a proposito: "Replicate Token" al estar listo y "Replicate API
 * Token" cuando falta la clave.
 */
const CASES: CopyCase[] = [
  { provider: 'gemini', ready: true, message: 'Google Gemini API Key is configured in BYOK storage.' },
  { provider: 'gemini', ready: false, message: 'Google Gemini API Key is not configured.' },
  { provider: 'openai', ready: true, message: 'OpenAI API Key is configured in BYOK storage.' },
  { provider: 'openai', ready: false, message: 'OpenAI API Key is not configured.' },
  { provider: 'openrouter', ready: true, message: 'OpenRouter API Key is configured in BYOK storage.' },
  { provider: 'openrouter', ready: false, message: 'OpenRouter API Key is not configured.' },
  { provider: 'claude', ready: true, message: 'Anthropic Claude API Key is configured in BYOK storage.' },
  { provider: 'claude', ready: false, message: 'Anthropic Claude API Key is not configured.' },
  { provider: 'huggingface', ready: true, message: 'Hugging Face Token is configured in BYOK storage.' },
  { provider: 'huggingface', ready: false, message: 'Hugging Face Token is not configured.' },
  { provider: 'replicate', ready: true, message: 'Replicate Token is configured in BYOK storage.' },
  { provider: 'replicate', ready: false, message: 'Replicate API Token is not configured.' },
];

for (const testCase of CASES) {
  const state = testCase.ready ? 'configured' : 'missing';
  assert.equal(
    byokStatusMessage(testCase.provider, testCase.ready),
    testCase.message,
    `${testCase.provider} (${state}) copy changed`
  );
}

console.log('=== BYOK Provider Copy Parity Suite ===');
console.log(`  [OK] ${CASES.length} per-provider status messages match the original modal copy`);
console.log('=== ALL BYOK COPY CHECKS PASSED ===');
