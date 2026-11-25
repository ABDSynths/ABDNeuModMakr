// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Bridge AxionikDB Model Reader
// Fetches and safely decodes Time Capsule model files from a
// local AxionikDB folder via Companion Bridge.
// ─────────────────────────────────────────────────────────

import type { BridgeCore } from './bridgeTypes.ts';

export interface AxionikReadFileEntry {
  path: string;
  content?: string;
  content_b64?: string;
  size?: number;
}

export interface AxionikReadModelResult {
  status: string;
  slug: string;
  sublibrary?: string;
  folder: string;
  files: AxionikReadFileEntry[];
  total_bytes?: number;
}

interface GlobalWithBuffer {
  Buffer?: {
    from(data: string, encoding: string): Uint8Array;
  };
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const bufApi = (globalThis as GlobalWithBuffer).Buffer;
  if (bufApi) {
    const raw = bufApi.from(b64, 'base64');
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    return copy.buffer;
  }
  throw new Error('Base64 decoder unavailable in runtime.');
}

/**
 * Validates relative path safety and decodes a bridge file payload
 * (`content_b64` or UTF-8 `content`) into `{ name, buffer }`.
 */
export function decodeBridgeFileEntry(
  entry: AxionikReadFileEntry
): { name: string; buffer: ArrayBuffer } {
  const norm = (entry.path || '').replace(/\\/g, '/').trim();
  const segments = norm.split('/');
  if (
    norm.length === 0 ||
    norm.length > 512 ||
    norm.startsWith('/') ||
    /^[a-zA-Z]:/.test(norm) ||
    norm.includes('\0') ||
    segments.some((seg) => seg.length === 0 || seg === '..')
  ) {
    throw new Error(`Unsafe bridge file path: "${entry.path}"`);
  }

  if (typeof entry.content_b64 === 'string') {
    return { name: norm, buffer: base64ToArrayBuffer(entry.content_b64) };
  }
  if (typeof entry.content === 'string') {
    const encoded = new TextEncoder().encode(entry.content);
    const copy = new Uint8Array(encoded.byteLength);
    copy.set(encoded);
    return { name: norm, buffer: copy.buffer };
  }
  throw new Error(`Bridge file entry "${norm}" has no readable content.`);
}

/**
 * Reads all allowed capsule files of an AxionikDB model folder from disk via Companion Bridge.
 */
export async function readAxionikModel(
  core: BridgeCore,
  libraryPath: string,
  slug: string,
  sublibrary = 'Default',
  timeoutMs = 30000
): Promise<AxionikReadModelResult> {
  if (!core.isConnected()) {
    throw new Error('Local companion bridge is offline.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${core.getUrl()}/api/fs/read_axionik_model`, {
      method: 'POST',
      headers: core.authHeaders({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify({
        library_path: libraryPath,
        slug,
        sublibrary,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      if (res.status === 401) core.notifyUnauthorized?.();
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `HTTP ${res.status}`);
    }
    return (await res.json()) as AxionikReadModelResult;
  } finally {
    clearTimeout(timer);
  }
}
