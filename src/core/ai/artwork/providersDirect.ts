// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Cover Artwork Providers: Gemini Imagen, OpenAI DALL-E & OpenRouter
// ─────────────────────────────────────────────────────────

import { convertImageToCoverWebp } from '../../coverArtwork.ts';
import type { ModelCoverArtwork } from '../../types.ts';
import { cloudByokClient, fetchWithTimeout } from '../CloudByokClient.ts';

export async function generateWithGeminiImagen(
  prompt: string,
  providedKey?: string
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const key = providedKey?.trim() || byok.geminiApiKey?.trim();
  if (!key) {
    throw new Error('Google Gemini API Key is missing. Please configure it in Settings (BYOK).');
  }

  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict';
  const body = {
    instances: [{ prompt }],
    parameters: {
      sampleCount: 1,
      aspectRatio: '1:1',
      outputMimeType: 'image/jpeg',
    },
  };

  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify(body),
    },
    45_000
  );

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`Google Imagen 3 API Error (HTTP ${res.status}): ${errorText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    predictions?: Array<{ bytesBase64Encoded?: string }>;
  };
  const b64 = data.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) {
    throw new Error('Google Imagen 3 did not return any image data in the response.');
  }

  const dataUrl = `data:image/jpeg;base64,${b64}`;
  const converted = await convertImageToCoverWebp(dataUrl, {
    targetSize: 512,
    originalName: 'gemini_imagen3_cover.webp',
  });
  return converted.artwork;
}

export async function generateWithOpenAiDallE(
  prompt: string,
  providedKey?: string
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const key = providedKey?.trim() || byok.openaiApiKey?.trim();
  if (!key) {
    throw new Error('OpenAI API Key is missing. Please configure it in Settings (BYOK).');
  }

  const res = await fetchWithTimeout(
    'https://api.openai.com/v1/images/generations',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json',
      }),
    },
    45_000
  );

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`OpenAI DALL-E 3 Error (HTTP ${res.status}): ${errorText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) {
    throw new Error('OpenAI DALL-E 3 did not return image data.');
  }

  const dataUrl = `data:image/png;base64,${b64}`;
  const converted = await convertImageToCoverWebp(dataUrl, {
    targetSize: 512,
    originalName: 'openai_dalle3_cover.webp',
  });
  return converted.artwork;
}

export async function generateWithOpenRouter(
  prompt: string,
  providedKey?: string
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const key = providedKey?.trim() || byok.openrouterApiKey?.trim();
  if (!key) {
    throw new Error('OpenRouter API Key is missing. Please configure it in Settings (BYOK).');
  }

  const res = await fetchWithTimeout(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://abd-neumodmakr.vercel.app',
        'X-Title': 'ABDNeuModMakr Synthesizer Studio',
      },
      body: JSON.stringify({
        model: 'black-forest-labs/flux-1-schnell',
        messages: [{ role: 'user', content: prompt }],
        modalities: ['image', 'text'],
      }),
    },
    45_000
  );

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`OpenRouter API Error (HTTP ${res.status}): ${errorText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string; images?: string[] } }>;
  };

  const choice = data.choices?.[0]?.message;
  let rawImg = choice?.images?.[0] || choice?.content;
  if (!rawImg) {
    throw new Error('OpenRouter did not return image data.');
  }
  if (!rawImg.startsWith('data:') && !rawImg.startsWith('http')) {
    rawImg = `data:image/webp;base64,${rawImg}`;
  }

  const converted = await convertImageToCoverWebp(rawImg, {
    targetSize: 512,
    originalName: 'openrouter_flux_cover.webp',
  });
  return converted.artwork;
}
