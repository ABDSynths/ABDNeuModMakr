// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Cover Artwork Providers: Claude, Hugging Face & Bridge
// ─────────────────────────────────────────────────────────

import { bridgeClient } from '../../bridge/BridgeClient.ts';
import { convertImageToCoverWebp } from '../../coverArtwork.ts';
import type { ModelCoverArtwork } from '../../types.ts';
import { cloudByokClient, fetchWithTimeout } from '../CloudByokClient.ts';
import { generateProceduralArtwork } from '../ProceduralAcousticArtwork.ts';
import type { ArtworkGenerationRequest } from './types.ts';

export async function generateWithClaude(
  request: ArtworkGenerationRequest
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const key = request.apiKey?.trim() || byok.claudeApiKey?.trim();
  if (!key) {
    throw new Error('Anthropic Claude API Key is missing. Please configure it in Settings (BYOK).');
  }

  let visualDirection: string | null = null;
  try {
    const response = await cloudByokClient.generateText(
      `Synthesizer patch: "${request.modelName}" (${request.category}). Aesthetic style: "${request.style}". Generate an ultra-vivid 2-sentence description of an album cover visualizing its sonic resonance and harmonics.`,
      {
        provider: 'claude',
        maxTokens: 100,
        temperature: 0.6,
        systemPrompt:
          'You are an acoustic album cover designer. Keep it under 2 sentences, focused on texture and light.',
      }
    );
    visualDirection = response.text;
  } catch {
    // Non-fatal: procedural rendering proceeds
  }

  return await generateProceduralArtwork({
    modelName: request.modelName,
    expandedName: request.expandedName,
    parameterSet: request.parameterSet,
    parameterSetName: request.parameterSetName,
    category: request.category,
    style: request.style,
    customPrompt: visualDirection || request.customPrompt,
    detectedF0Hz: request.detectedF0Hz,
    width: 512,
    height: 512,
  });
}

export async function generateWithHuggingFace(
  prompt: string,
  providedKey?: string
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const token = providedKey?.trim() || byok.huggingfaceToken?.trim();
  if (!token) {
    throw new Error('Hugging Face User Token is missing. Please configure it in Settings (BYOK).');
  }

  const endpoint =
    'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell';
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inputs: prompt }),
    },
    45_000
  );

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`Hugging Face API Error (HTTP ${res.status}): ${errorText.slice(0, 300)}`);
  }

  const arrayBuf = await res.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);
  const converted = await convertImageToCoverWebp(bytes, {
    targetSize: 512,
    originalName: 'hf_flux_cover.webp',
  });
  return converted.artwork;
}

export async function generateWithCompanionBridge(
  request: ArtworkGenerationRequest,
  prompt: string
): Promise<ModelCoverArtwork> {
  const bridgeUrl = `${bridgeClient.getUrl()}/api/generate-artwork`;

  const res = await fetchWithTimeout(
    bridgeUrl,
    {
      method: 'POST',
      headers: bridgeClient.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        prompt,
        style: request.style,
        model_name: request.modelName,
        parameter_set: request.parameterSet ?? 0,
      }),
    },
    30_000
  );

  if (!res.ok) {
    throw new Error(
      `Companion Bridge returned HTTP ${res.status}. Check if bridge/server.py is running.`
    );
  }

  const data = (await res.json()) as {
    success: boolean;
    image_base64?: string;
    format?: string;
    error?: string;
  };

  if (!data.success || !data.image_base64) {
    throw new Error(data.error || 'Companion Bridge did not return artwork image data.');
  }

  const mime = data.format === 'webp' ? 'image/webp' : 'image/png';
  const dataUrl = `data:${mime};base64,${data.image_base64}`;
  const converted = await convertImageToCoverWebp(dataUrl, {
    targetSize: 512,
    originalName: 'bridge_companion_cover.webp',
  });
  return converted.artwork;
}
