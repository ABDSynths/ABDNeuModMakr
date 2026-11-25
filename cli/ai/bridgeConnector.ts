// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Local Companion Bridge AI Connector
// ─────────────────────────────────────────────────────────

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:7860';

export function resolveBridgeToken(overrideToken?: string): string {
  if (overrideToken && overrideToken.trim()) return overrideToken.trim();
  if (process.env.ABD_BRIDGE_TOKEN && process.env.ABD_BRIDGE_TOKEN.trim()) {
    return process.env.ABD_BRIDGE_TOKEN.trim();
  }

  const rootCandidate = join(process.cwd(), 'bridge', '.bridge_token');
  if (existsSync(rootCandidate)) {
    try {
      const tok = readFileSync(rootCandidate, 'utf-8').trim();
      if (tok.length >= 16) return tok;
    } catch { /* ignore */ }
  }

  const appData = process.env.APPDATA || (process.platform === 'darwin'
    ? join(process.env.HOME || '', 'Library', 'Application Support')
    : join(process.env.HOME || '', '.config'));
  const sysCandidate = join(appData, 'ABDSynths', 'NeuModMakr', '.bridge_token');
  if (existsSync(sysCandidate)) {
    try {
      const tok = readFileSync(sysCandidate, 'utf-8').trim();
      if (tok.length >= 16) return tok;
    } catch { /* ignore */ }
  }

  return '';
}

export interface BridgeHealthReport {
  connected: boolean;
  url: string;
  device: string;
  gpu: boolean;
  python: string;
  version: string;
  vramTotalMb?: number;
  vramAllocatedMb?: number;
  capabilities: string[];
  error?: string;
}

export async function checkBridgeStatus(url = DEFAULT_BRIDGE_URL, token?: string): Promise<BridgeHealthReport> {
  const cleanUrl = url.replace(/\/+$/, '');
  const tok = resolveBridgeToken(token);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (tok) headers['X-Bridge-Token'] = tok;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${cleanUrl}/api/capabilities`, { method: 'GET', headers, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { connected: false, url: cleanUrl, device: 'N/A', gpu: false, python: 'N/A', version: 'N/A', capabilities: [], error: `HTTP ${res.status}` };
    }

    const caps = (await res.json()) as Record<string, unknown>;
    let vramTotal: number | undefined;
    let vramAlloc: number | undefined;

    try {
      const memRes = await fetch(`${cleanUrl}/api/memory`, { method: 'GET', headers });
      if (memRes.ok) {
        const mem = (await memRes.json()) as Record<string, unknown>;
        vramTotal = typeof mem.vram_total_mb === 'number' ? mem.vram_total_mb : undefined;
        vramAlloc = typeof mem.vram_allocated_mb === 'number' ? mem.vram_allocated_mb : undefined;
      }
    } catch { /* ignore */ }

    return {
      connected: true,
      url: cleanUrl,
      device: (caps.device as string) || (caps.gpu_name as string) || 'CPU',
      gpu: Boolean(caps.gpu),
      python: (caps.python as string) || 'unknown',
      version: (caps.version as string) || '1.0.0',
      vramTotalMb: vramTotal,
      vramAllocatedMb: vramAlloc,
      capabilities: Array.isArray(caps.capabilities) ? (caps.capabilities as string[]) : [],
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      connected: false,
      url: cleanUrl,
      device: 'N/A',
      gpu: false,
      python: 'N/A',
      version: 'N/A',
      capabilities: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function enhanceAudioViaBridge(
  wavData: Uint8Array,
  url = DEFAULT_BRIDGE_URL,
  token?: string,
  targetSr = 96000
): Promise<Uint8Array> {
  const cleanUrl = url.replace(/\/+$/, '');
  const tok = resolveBridgeToken(token);
  const headers: Record<string, string> = {
    'Content-Type': 'audio/wav',
    'X-Target-Sample-Rate': String(targetSr),
    'X-Capabilities': 'resample-96k,harmonic-bwe,loop-expansion',
  };
  if (tok) headers['X-Bridge-Token'] = tok;

  const res = await fetch(`${cleanUrl}/api/enhance`, {
    method: 'POST',
    headers,
    body: Buffer.from(wavData),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI Audio Enhance failed (${res.status}): ${errText}`);
  }

  const ab = await res.arrayBuffer();
  return new Uint8Array(ab);
}

export async function separateStemsViaBridge(
  wavData: Uint8Array,
  url = DEFAULT_BRIDGE_URL,
  token?: string,
  stems: string[] = ['vocals', 'instrumental']
): Promise<Record<string, Uint8Array>> {
  const cleanUrl = url.replace(/\/+$/, '');
  const tok = resolveBridgeToken(token);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (tok) headers['X-Bridge-Token'] = tok;

  const b64 = Buffer.from(wavData).toString('base64');
  const res = await fetch(`${cleanUrl}/api/separate-stems`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ audio_base64: b64, stems, filename: 'input.wav' }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI Stem Separation failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { stems?: Record<string, string> };
  const out: Record<string, Uint8Array> = {};
  if (data.stems) {
    for (const [key, val] of Object.entries(data.stems)) {
      out[key] = new Uint8Array(Buffer.from(val, 'base64'));
    }
  }
  return out;
}
