// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: disponibilidad de proveedores
//
// Los seis proveedores BYOK comparten forma (clave en `cloudByokClient`), así
// que se describen en una tabla indexada por proveedor: el tipo garantiza que
// no existe una rama "desconocido" inalcanzable.
// ─────────────────────────────────────────────────────────

import { cloudByokClient } from '../../core/ai/CloudByokClient.ts';
import type { ByokConfig, ByokKeyField } from '../../core/ai/CloudByokClient.ts';
import type { ArtworkProvider } from '../../core/ai/ModelArtworkGenerator.ts';
import { bridgeClient } from '../../core/bridge/BridgeClient.ts';
import type { ArtworkProviderStatus } from './types.ts';

export type ByokArtworkProvider = Exclude<ArtworkProvider, 'procedural' | 'bridge'>;

interface ByokProviderDescriptor {
  key: ByokKeyField;
  /** Copy de "is configured in BYOK storage" (paridad con el modal original). */
  configuredLabel: string;
  /** Copy de "is not configured"; en Replicate diverge a proposito del anterior. */
  missingLabel: string;
  /** Solo los cuatro primeros se auto-seleccionan al abrir el modal. */
  autoSelect: boolean;
}

/** El orden de inserción es el de preferencia en `detectPreferredProvider`. */
const BYOK_PROVIDERS: Record<ByokArtworkProvider, ByokProviderDescriptor> = {
  gemini: {
    key: 'geminiApiKey',
    configuredLabel: 'Google Gemini API Key',
    missingLabel: 'Google Gemini API Key',
    autoSelect: true,
  },
  openai: {
    key: 'openaiApiKey',
    configuredLabel: 'OpenAI API Key',
    missingLabel: 'OpenAI API Key',
    autoSelect: true,
  },
  openrouter: {
    key: 'openrouterApiKey',
    configuredLabel: 'OpenRouter API Key',
    missingLabel: 'OpenRouter API Key',
    autoSelect: true,
  },
  claude: {
    key: 'claudeApiKey',
    configuredLabel: 'Anthropic Claude API Key',
    missingLabel: 'Anthropic Claude API Key',
    autoSelect: true,
  },
  huggingface: {
    key: 'huggingfaceToken',
    configuredLabel: 'Hugging Face Token',
    missingLabel: 'Hugging Face Token',
    autoSelect: false,
  },
  replicate: {
    key: 'replicateToken',
    configuredLabel: 'Replicate Token',
    missingLabel: 'Replicate API Token',
    autoSelect: false,
  },
};

/**
 * Mensaje de estado BYOK con el copy original por proveedor. Aislado para que
 * la paridad de textos se pueda verificar sin depender de claves guardadas.
 */
export function byokStatusMessage(provider: ByokArtworkProvider, ready: boolean): string {
  const descriptor = BYOK_PROVIDERS[provider];
  return ready
    ? `${descriptor.configuredLabel} is configured in BYOK storage.`
    : `${descriptor.missingLabel} is not configured.`;
}

function isConfigured(byok: ByokConfig, key: ByokKeyField): boolean {
  const raw = byok[key];
  return typeof raw === 'string' && raw.trim().length > 0;
}

/** Proveedor preferido: primera clave BYOK configurada, o procedural. */
export function detectPreferredProvider(): ArtworkProvider {
  const byok = cloudByokClient.getConfig();
  for (const provider of Object.keys(BYOK_PROVIDERS) as ByokArtworkProvider[]) {
    const descriptor = BYOK_PROVIDERS[provider];
    if (descriptor.autoSelect && isConfigured(byok, descriptor.key)) return provider;
  }
  return 'procedural';
}

export function getProviderKeyStatus(provider: ArtworkProvider): ArtworkProviderStatus {
  if (provider === 'procedural') {
    return {
      message: 'Direct mathematical canvas rendering. 100% offline, zero latency, zero cost.',
      statusClass: 'status-ok',
      showSettingsLink: false,
      isReady: true,
    };
  }
  if (provider === 'bridge') {
    if (bridgeClient.isConnected()) {
      return {
        message: 'Companion Bridge active at http://127.0.0.1:7860.',
        statusClass: 'status-ok',
        showSettingsLink: false,
        isReady: true,
      };
    }
    return {
      message:
        'Companion Bridge offline (:7860). Generating will ask confirmation before using the Procedural fallback.',
      statusClass: 'status-warn',
      showSettingsLink: false,
      isReady: false,
    };
  }

  const descriptor = BYOK_PROVIDERS[provider];
  const ready = isConfigured(cloudByokClient.getConfig(), descriptor.key);
  return {
    message: byokStatusMessage(provider, ready),
    statusClass: ready ? 'status-ok' : 'status-warn',
    showSettingsLink: !ready,
    isReady: ready,
  };
}
