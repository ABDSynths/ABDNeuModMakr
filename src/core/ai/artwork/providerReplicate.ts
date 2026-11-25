// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Cover Artwork Provider: Replicate (FLUX.1-schnell)
// ─────────────────────────────────────────────────────────

import { delay } from '../../asyncUtils.ts';
import { convertImageToCoverWebp } from '../../coverArtwork.ts';
import { assertSafeExternalHttpsUrl } from '../../security/ssrf.ts';
import type { ModelCoverArtwork } from '../../types.ts';
import { cloudByokClient, fetchWithTimeout } from '../CloudByokClient.ts';

export async function generateWithReplicate(
  prompt: string,
  providedKey?: string
): Promise<ModelCoverArtwork> {
  const byok = cloudByokClient.getConfig();
  const token = providedKey?.trim() || byok.replicateToken?.trim();
  if (!token) {
    throw new Error('Replicate API Token is missing. Please configure it in Settings (BYOK).');
  }

  const createRes = await cloudByokClient.fetchReplicate(
    '/v1/models/black-forest-labs/flux-schnell/predictions',
    token,
    {
      method: 'POST',
      body: {
        input: {
          prompt,
          aspect_ratio: '1:1',
          output_format: 'webp',
        },
      },
    }
  );

  if (!createRes.ok) {
    const errorText = await createRes.text().catch(() => '');
    throw new Error(`Replicate API Error (HTTP ${createRes.status}): ${errorText.slice(0, 300)}`);
  }

  let prediction = (await createRes.json()) as {
    id: string;
    status: string;
    output?: string | string[];
    error?: string;
    urls?: { get?: string };
  };

  let getUrl = prediction.urls?.get || `/v1/predictions/${prediction.id}`;
  if (getUrl.startsWith('http://') || getUrl.startsWith('https://')) {
    try {
      const parsedGetUrl = new URL(getUrl);
      if (parsedGetUrl.hostname !== 'api.replicate.com') {
        throw new Error(`Unsafe replicate poll host: ${parsedGetUrl.hostname}`);
      }
      getUrl = parsedGetUrl.pathname + parsedGetUrl.search;
    } catch (e) {
      throw new Error(`Invalid replicate poll URL: ${e}`);
    }
  }

  const maxAttempts = 15;
  for (let i = 0; i < maxAttempts; i++) {
    if (prediction.status === 'succeeded' && prediction.output) break;
    if (prediction.status === 'failed' || prediction.status === 'canceled') {
      throw new Error(`Replicate generation failed: ${prediction.error || 'Unknown error'}`);
    }

    await delay(3000);

    const pollRes = await cloudByokClient.fetchReplicate(getUrl, token, {
      method: 'GET',
    });
    if (!pollRes.ok) break;
    prediction = (await pollRes.json()) as typeof prediction;
  }

  const rawOutputUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (!rawOutputUrl) {
    throw new Error('Replicate generation timed out or returned no output URL.');
  }

  const outputUrl = assertSafeExternalHttpsUrl(rawOutputUrl);
  const imgRes = await fetchWithTimeout(outputUrl, {}, 45_000);
  if (!imgRes.ok) {
    throw new Error(`Failed to download output image from Replicate: HTTP ${imgRes.status}`);
  }

  const imgBuf = await imgRes.arrayBuffer();
  const converted = await convertImageToCoverWebp(new Uint8Array(imgBuf), {
    targetSize: 512,
    originalName: 'replicate_flux_cover.webp',
  });
  return converted.artwork;
}
