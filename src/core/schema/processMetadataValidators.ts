import type {
  CustomMetadataTag,
  ExtendedModelMetadata,
  ModelCoverArtwork,
} from '../types.ts';
import {
  asFiniteNumber,
  fieldError,
  isRecord,
  MAX_CUSTOM_ATTRIBUTE_COUNT,
  MAX_ORIGINAL_NAME_LENGTH,
  MAX_TAG_COUNT,
  MAX_WEBP_BYTES,
  validateSourceUrl,
  validateWebpDataUrl,
} from './constantsAndGuards.ts';

export function validateCoverArtwork(raw: unknown): ModelCoverArtwork | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (typeof raw['webpDataUrl'] !== 'string' || !raw['webpDataUrl'].startsWith('data:image/webp;base64,')) {
    return undefined;
  }
  const webpDataUrl = validateWebpDataUrl('processConfig.coverArtwork.webpDataUrl', raw['webpDataUrl']);
  const rawOriginal =
    typeof raw['originalName'] === 'string' && raw['originalName'].trim().length > 0
      ? raw['originalName'].trim()
      : 'cover.webp';
  if (rawOriginal.length > MAX_ORIGINAL_NAME_LENGTH || /[<>"'&]/.test(rawOriginal) || rawOriginal.includes('..')) {
    throw fieldError('processConfig.coverArtwork.originalName', `must be 1..${MAX_ORIGINAL_NAME_LENGTH} sin <>&"' ni ..`);
  }
  return {
    webpDataUrl,
    byteLength: Math.max(0, Math.min(MAX_WEBP_BYTES, Math.round(asFiniteNumber(raw['byteLength']) ?? (webpDataUrl.length * 3) / 4))),
    width: Math.max(1, Math.min(2048, Math.round(asFiniteNumber(raw['width']) ?? 512))),
    height: Math.max(1, Math.min(2048, Math.round(asFiniteNumber(raw['height']) ?? 512))),
    originalName: rawOriginal,
    updatedAt: typeof raw['updatedAt'] === 'string' ? raw['updatedAt'] : new Date().toISOString(),
  };
}

export function validateExtendedMetadata(raw: unknown): ExtendedModelMetadata | undefined {
  if (!isRecord(raw)) return undefined;
  const asStr = (v: unknown): string | undefined => (typeof v === 'string' ? v.trim() : undefined);
  const customAttrs: CustomMetadataTag[] = [];
  if (Array.isArray(raw['customAttributes'])) {
    if (raw['customAttributes'].length > MAX_CUSTOM_ATTRIBUTE_COUNT) {
      throw fieldError(
        'processConfig.extendedMetadata.customAttributes',
        `too many attributes (${raw['customAttributes'].length}, max ${MAX_CUSTOM_ATTRIBUTE_COUNT})`
      );
    }
    for (const item of raw['customAttributes']) {
      if (isRecord(item) && typeof item['tag'] === 'string' && typeof item['value'] === 'string') {
        const t = item['tag'].trim();
        const v = item['value'].trim();
        if (t.length > 0) customAttrs.push({ tag: t, value: v });
      }
    }
  }
  const safeSourceUrl = validateSourceUrl('processConfig.extendedMetadata.sourceUrl', raw['sourceUrl']);
  let tags: string[] | undefined;
  if (Array.isArray(raw['tags'])) {
    if (raw['tags'].length > MAX_TAG_COUNT) {
      throw fieldError(
        'processConfig.extendedMetadata.tags',
        `too many tags (${raw['tags'].length}, max ${MAX_TAG_COUNT})`
      );
    }
    tags = raw['tags'].filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
  }
  return {
    ...(asStr(raw['author']) ? { author: asStr(raw['author']) } : {}),
    ...(asStr(raw['vendor']) ? { vendor: asStr(raw['vendor']) } : {}),
    ...(asStr(raw['version']) ? { version: asStr(raw['version']) } : {}),
    ...(asStr(raw['releaseYear']) ? { releaseYear: asStr(raw['releaseYear']) } : {}),
    ...(safeSourceUrl ? { sourceUrl: safeSourceUrl } : {}),
    ...(asStr(raw['sourceFormat']) ? { sourceFormat: asStr(raw['sourceFormat']) } : {}),
    ...(asStr(raw['sourcePresetName']) ? { sourcePresetName: asStr(raw['sourcePresetName']) } : {}),
    ...(asStr(raw['license']) ? { license: asStr(raw['license']) } : {}),
    ...(asStr(raw['copyright']) ? { copyright: asStr(raw['copyright']) } : {}),
    ...(asStr(raw['description']) ? { description: asStr(raw['description']) } : {}),
    ...(tags !== undefined ? { tags } : {}),
    ...(customAttrs.length > 0 ? { customAttributes: customAttrs } : {}),
  };
}
