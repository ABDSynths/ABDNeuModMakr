// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule cover adoption (Fase 14)
// ─────────────────────────────────────────────────────────

import type { TimeCapsuleManifest } from '../types.ts';
import { parseWebpDimensions, webpBytesToDataUrl } from '../coverArtwork.ts';

/**
 * Adopts a validated `05_extended_model/cover.webp` into the manifest when the
 * manifest itself carries no cover artwork.
 */
export function adoptCoverArtworkIntoManifest(
  manifest: TimeCapsuleManifest | null,
  coverWebpBytes: Uint8Array | null
): TimeCapsuleManifest | null {
  if (!manifest || !coverWebpBytes || manifest.processConfig.coverArtwork) {
    return manifest;
  }

  const dims = parseWebpDimensions(coverWebpBytes);
  manifest.processConfig.coverArtwork = {
    webpDataUrl: webpBytesToDataUrl(coverWebpBytes),
    width: manifest.coverArtworkMeta?.width ?? dims.width,
    height: manifest.coverArtworkMeta?.height ?? dims.height,
    byteLength: coverWebpBytes.byteLength,
    originalName: manifest.coverArtworkMeta?.originalName ?? 'cover.webp',
    updatedAt: manifest.coverArtworkMeta?.updatedAt ?? manifest.createdAt,
  };
  return manifest;
}
