// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Cover Artwork: declaraciones de honestidad IA
//
// Único punto donde el estado del modal se traduce a `aiHonesty`, para que el
// botón, el tooltip y el diálogo de consentimiento describan la misma ejecución.
// ─────────────────────────────────────────────────────────

import { cloudByokClient } from '../../core/ai/CloudByokClient.ts';
import { resolveAiActionDeclaration } from '../../core/ai/aiHonesty.ts';
import type { AiActionDeclaration } from '../../core/ai/honesty/types.ts';
import type { ArtworkProvider } from '../../core/ai/ModelArtworkGenerator.ts';
import { bridgeClient } from '../../core/bridge/BridgeClient.ts';
import { getProviderKeyStatus } from './providerKeyStatus.ts';

/** Etiqueta/tooltip del botón Generar y consentimiento del fallback procedural. */
export function resolveGenerateDeclaration(provider: ArtworkProvider): AiActionDeclaration {
  return resolveAiActionDeclaration('artwork-generate', {
    isBridgeConnected: bridgeClient.isConnected(),
    selectedArtworkProvider: provider,
    artworkProviderReady: getProviderKeyStatus(provider).isReady,
  });
}

/** Etiqueta/tooltip de enriquecer prompt y su consentimiento de fallback local. */
export function resolveLlmPromptDeclaration(): AiActionDeclaration {
  return resolveAiActionDeclaration('artwork-llm-prompt', {
    isBridgeConnected: bridgeClient.isConnected(),
    activeTextLlmProvider: cloudByokClient.getFirstAvailableTextProvider(),
  });
}
