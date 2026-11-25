import {
  coverBytesDeclaredDimensions,
  MAX_IMPORTED_COVER_DIMENSION_PX,
} from '../coverArtwork.ts';
import { clamp } from '../dsp/DspMath.ts';
import { DEFAULT_MASTER_WAVE_CONFIG } from '../dsp/MasterWaveEnhancer.ts';
import { isBlockedHostname } from '../security/ssrf.ts';

export const SESSION_MAGIC = 'NEURONMM_SESSION';
export const SESSION_SCHEMA_VERSION = '1.2.0';

/** Max model-name length: 11 chars on classic hardware, 128 in modern/extended. */
export const MAX_MODEL_NAME_LEGACY = 11;
export const MAX_MODEL_NAME_MODERN = 128;

/** Hard caps against structural JSON bombs. */
export const MAX_ZONE_COUNT = 128;
export const MAX_EXTENDED_REGION_COUNT = 1024;
export const MAX_CUSTOM_ATTRIBUTE_COUNT = 256;
export const MAX_TAG_COUNT = 256;

export const MAX_ID_LENGTH = 128;
export const MAX_SESSION_NAME_LENGTH = 64;
export const MAX_SAMPLE_NAME_LENGTH = 256;
export const MAX_ORIGINAL_NAME_LENGTH = 128;
export const MAX_WEBP_DATA_URL_LENGTH = 700_000;
export const MAX_WEBP_BYTES = 1_048_576;
export const MAX_ENDPOINT_LENGTH = 500;
export const ID_PATTERN = /^[A-Za-z0-9-_]+$/;
export const SAMPLE_NAME_PATTERN = /^[\w\-. /\\()\[\]]+$/u;

export const clampNum = clamp;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function finiteClamped(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.min(max, Math.max(min, val));
  }
  return fallback;
}

export function fieldError(field: string, reason: string): Error {
  return new Error(`Invalid session JSON: field '${field}' ${reason}`);
}

export function isSafeSampleName(v: string): boolean {
  if (v.length === 0 || v.length > MAX_SAMPLE_NAME_LENGTH) return false;
  if (v.includes('..')) return false;
  if (v.startsWith('/') || v.startsWith('\\')) return false;
  if (/^[a-zA-Z]:[\\/]/.test(v)) return false;
  return SAMPLE_NAME_PATTERN.test(v);
}

export function validateIdField(field: string, v: unknown, fallback: () => string): string {
  if (typeof v !== 'string' || v.length === 0) return fallback();
  const t = v.trim();
  if (t.length === 0 || t.length > MAX_ID_LENGTH || !ID_PATTERN.test(t)) {
    throw fieldError(field, `must match ${ID_PATTERN} (1..${MAX_ID_LENGTH})`);
  }
  return t;
}

/** Bloquea SSRF (169.254/10/8/172.16/12/192.168/16/0.0.0.0/*.local), salvo loopback explícito. */
export function validateAiBridgeEndpoint(v: unknown): string {
  const fallback = DEFAULT_MASTER_WAVE_CONFIG.aiBridgeEndpoint ?? 'http://127.0.0.1:7860/api/enhance';
  if (v === undefined) return fallback;
  if (typeof v !== 'string') throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', 'must be a URL string');
  const t = v.trim();
  if (t.length === 0 || t.length > MAX_ENDPOINT_LENGTH) {
    throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', `must be 1..${MAX_ENDPOINT_LENGTH} chars`);
  }
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', 'must be a valid http(s) URL');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', 'must use http(s)');
  }
  if (u.username || u.password) {
    throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', 'credentials in URL are blocked');
  }
  if (isBlockedHostname(u.hostname)) {
    throw fieldError('processConfig.masterWaveConfig.aiBridgeEndpoint', 'private/link-local hosts are blocked');
  }
  return t;
}

/** S2.3: `sourceUrl` solo http(s) — bloquea `javascript:`/`data:` (stored-XSS vía <a href>). */
export function validateSourceUrl(field: string, v: unknown): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== 'string') throw fieldError(field, 'must be a URL string');
  const t = v.trim();
  if (t.length === 0) return undefined;
  if (t.length > MAX_ENDPOINT_LENGTH) {
    throw fieldError(field, `must be 1..${MAX_ENDPOINT_LENGTH} chars`);
  }
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    throw fieldError(field, 'must be a valid http(s) URL');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw fieldError(field, 'only http(s) URLs are allowed');
  }
  return t;
}

export function validateWebpDataUrl(field: string, v: unknown): string {
  if (typeof v !== 'string' || !v.startsWith('data:image/webp;base64,')) {
    throw fieldError(field, 'must start with data:image/webp;base64,');
  }
  if (v.length > MAX_WEBP_DATA_URL_LENGTH) {
    throw fieldError(field, `too large (${v.length} chars, max ${MAX_WEBP_DATA_URL_LENGTH})`);
  }
  try {
    const b64 = v.slice(v.indexOf(',') + 1, v.indexOf(',') + 1 + 120);
    const head = atob(b64.slice(0, Math.floor(b64.length / 4) * 4));
    const bytes = new Uint8Array(head.length);
    for (let i = 0; i < head.length; i++) bytes[i] = head.charCodeAt(i);
    const dims = coverBytesDeclaredDimensions(bytes);
    if (
      !dims ||
      dims.width > MAX_IMPORTED_COVER_DIMENSION_PX ||
      dims.height > MAX_IMPORTED_COVER_DIMENSION_PX
    ) {
      throw fieldError(
        field,
        `dimensions out of bounds (${dims ? `${dims.width}x${dims.height}` : 'unreadable'}, max ${MAX_IMPORTED_COVER_DIMENSION_PX})`
      );
    }
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Invalid session JSON')) throw e;
    throw fieldError(field, 'unreadable cover header');
  }
  return v;
}
