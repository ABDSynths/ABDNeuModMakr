import { cloudByokClient } from '../../ai/CloudByokClient.ts';
import { generateModelArtwork, type ArtworkProvider } from '../../ai/ModelArtworkGenerator.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type { AiAssistanceConfig, ModelCoverArtwork } from '../../types.ts';

/**
 * Generates 512x512 WebP Cover Artwork during the pipeline (Step 14) according to
 * the configured AI stage (`local-ai` -> Companion Bridge SD-Turbo, `cloud-ai` -> Cloud BYOK,
 * or `procedural` -> Deterministic Canvas Spectrogram), falling back safely to procedural
 * if the remote/local AI endpoint fails.
 */
export async function generatePipelineModelArtwork(params: {
  modelName: string;
  expandedName?: string;
  parameterSet?: number;
  category?: string;
  sampleNames?: string[];
  aiConfig?: AiAssistanceConfig | null;
}): Promise<ModelCoverArtwork | null> {
  const mode = params.aiConfig?.enabled ? (params.aiConfig.coverArtwork ?? 'procedural') : 'procedural';
  let preferredProvider: ArtworkProvider = 'procedural';

  if (mode === 'local-ai' && bridgeClient.isConnected()) {
    preferredProvider = 'bridge';
  } else if (mode === 'cloud-ai') {
    const byokCfg = cloudByokClient.getConfig();
    if (byokCfg.geminiApiKey?.trim()) preferredProvider = 'gemini';
    else if (byokCfg.openaiApiKey?.trim()) preferredProvider = 'openai';
    else if (byokCfg.openrouterApiKey?.trim()) preferredProvider = 'openrouter';
    else if (byokCfg.huggingfaceToken?.trim()) preferredProvider = 'huggingface';
    else if (byokCfg.replicateToken?.trim()) preferredProvider = 'replicate';
    else if (byokCfg.claudeApiKey?.trim()) preferredProvider = 'claude';
  }

  const res = await generateModelArtwork({
    modelName: params.modelName,
    expandedName: params.expandedName || params.modelName,
    parameterSet: params.parameterSet ?? 0,
    category: params.category,
    sampleNames: params.sampleNames,
    style: 'cyberpunk',
    provider: preferredProvider,
  });

  if (res.success && res.coverArtwork) {
    return res.coverArtwork;
  }

  if (preferredProvider !== 'procedural') {
    const fallback = await generateModelArtwork({
      modelName: params.modelName,
      expandedName: params.expandedName || params.modelName,
      parameterSet: params.parameterSet ?? 0,
      category: params.category,
      sampleNames: params.sampleNames,
      style: 'cyberpunk',
      provider: 'procedural',
    });
    if (fallback.success && fallback.coverArtwork) {
      return fallback.coverArtwork;
    }
  }

  return null;
}
