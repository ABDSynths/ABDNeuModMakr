// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AI Model Cover Artwork Generator (Orchestrator Facade)
// Multi-provider orchestrator & re-exports for `./artwork/*`.
// ─────────────────────────────────────────────────────────

import type { ModelCoverArtwork } from '../types.ts';
import { buildAcousticArtworkPrompt } from './artwork/promptBuilder.ts';
import { generateWithReplicate } from './artwork/providerReplicate.ts';
import {
  generateWithClaude,
  generateWithCompanionBridge,
  generateWithHuggingFace,
} from './artwork/providersClaudeHfBridge.ts';
import {
  generateWithGeminiImagen,
  generateWithOpenAiDallE,
  generateWithOpenRouter,
} from './artwork/providersDirect.ts';
import type { ArtworkGenerationRequest, ArtworkGenerationResult } from './artwork/types.ts';
import { generateProceduralArtwork } from './ProceduralAcousticArtwork.ts';

export {
  ARTWORK_STYLES,
  type ArtworkGenerationRequest,
  type ArtworkGenerationResult,
  type ArtworkProvider,
  type ArtworkStyleInfo,
  type ArtworkStylePreset,
  type DetectedAcousticMotif,
} from './artwork/types.ts';

export {
  buildAcousticArtworkPrompt,
  enhancePromptWithByokLlm,
  extractAcousticInstrumentMotif,
} from './artwork/promptBuilder.ts';

export async function generateModelArtwork(
  request: ArtworkGenerationRequest
): Promise<ArtworkGenerationResult> {
  const startTime = Date.now();
  const prompt = buildAcousticArtworkPrompt(request);

  try {
    let coverArtwork: ModelCoverArtwork;

    if (request.provider === 'procedural') {
      coverArtwork = await generateProceduralArtwork({
        modelName: request.modelName,
        expandedName: request.expandedName,
        parameterSet: request.parameterSet,
        parameterSetName: request.parameterSetName,
        category: request.category,
        style: request.style,
        detectedF0Hz: request.detectedF0Hz,
        width: 512,
        height: 512,
      });
    } else if (request.provider === 'gemini') {
      coverArtwork = await generateWithGeminiImagen(prompt, request.apiKey);
    } else if (request.provider === 'openai') {
      coverArtwork = await generateWithOpenAiDallE(prompt, request.apiKey);
    } else if (request.provider === 'openrouter') {
      coverArtwork = await generateWithOpenRouter(prompt, request.apiKey);
    } else if (request.provider === 'claude') {
      coverArtwork = await generateWithClaude(request);
    } else if (request.provider === 'huggingface') {
      coverArtwork = await generateWithHuggingFace(prompt, request.apiKey);
    } else if (request.provider === 'replicate') {
      coverArtwork = await generateWithReplicate(prompt, request.apiKey);
    } else if (request.provider === 'bridge') {
      coverArtwork = await generateWithCompanionBridge(request, prompt);
    } else {
      throw new Error(`Unsupported artwork provider: "${request.provider}"`);
    }

    return {
      success: true,
      coverArtwork,
      promptUsed: prompt,
      providerUsed: request.provider,
      generationTimeMs: Date.now() - startTime,
    };
  } catch (err) {
    return {
      success: false,
      promptUsed: prompt,
      providerUsed: request.provider,
      error: err instanceof Error ? err.message : String(err),
      generationTimeMs: Date.now() - startTime,
    };
  }
}
