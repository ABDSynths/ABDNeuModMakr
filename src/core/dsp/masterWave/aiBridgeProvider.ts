import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type { MasterWaveConfig } from '../../types.ts';
import { decodeWav, encodeWavPcm24 } from '../WavDecoder.ts';

export const DEFAULT_MASTER_WAVE_CONFIG: MasterWaveConfig = {
  promotionMethod: 'dsp-enhanced',
  channelLayout: 'original',
  targetSampleRate: 96000,
  targetBitDepth: 24,
  minLoopDurationSec: 4.0,
  enableBandwidthExtension: true,
  enableDenoiseGate: true,
  aiBridgeEndpoint: 'http://127.0.0.1:7860/api/enhance',
};

/**
 * Fase 8.4 — Pluggable AI Audio Enhancement Provider interface
 * (supports AudioSR, HTDemucs, BigVGAN, and Latent Audio Outpainting).
 */
export type AiModelCapability =
  | 'audiosr'
  | 'htdemucs'
  | 'bigvgan'
  | 'outpaint-loop'
  | 'denoise-ai'
  | 'ddsp-harmonic-residual'
  | 'vae-latent-encode';

export interface AiEnhancementRequest {
  channels: Float32Array[];
  sampleRate: number;
  targetSampleRate: number;
  capabilities: AiModelCapability[];
  loopStart?: number;
  loopEnd?: number;
  targetLoopDurationSec?: number;
  endpoint?: string;
  /** Fase 30/34: Optional captured Noise Profile so AI super-resolution / outpainting suppresses noise rather than amplifying it into HD partials. */
  noiseProfile?: {
    levelDbfs: number;
    hum50HzDb?: number;
    hum60HzDb?: number;
    spectrumBands?: number[];
  };
}

export interface AiEnhancementResponse {
  channels: Float32Array[];
  sampleRate: number;
  loopStart?: number;
  loopEnd?: number;
  providerName: string;
}

export interface AudioEnhancementProvider {
  readonly id: string;
  readonly name: string;
  readonly capabilities: readonly AiModelCapability[];
  isAvailable(endpoint?: string): Promise<boolean>;
  enhance(request: AiEnhancementRequest): Promise<AiEnhancementResponse>;
}

/**
 * Local / Hybrid HTTP AI Bridge Provider (connects to local Python FastAPI / Gradio
 * server running AudioSR / HTDemucs / BigVGAN, with automatic timeout & fallback).
 */
export class HttpAiBridgeProvider implements AudioEnhancementProvider {
  public readonly id = 'http-local-ai-bridge';
  public readonly name = 'Local AI Bridge (AudioSR / Demucs / BigVGAN)';
  public readonly capabilities: readonly AiModelCapability[] = [
    'audiosr',
    'htdemucs',
    'bigvgan',
    'outpaint-loop',
  ];

  public async isAvailable(endpoint = DEFAULT_MASTER_WAVE_CONFIG.aiBridgeEndpoint): Promise<boolean> {
    if (!endpoint || typeof fetch === 'undefined') return false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 900);
      const healthUrl = endpoint.replace(/\/enhance\/?$/, '/health');
      const res = await fetch(healthUrl, { method: 'GET', signal: controller.signal });
      clearTimeout(timer);
      return res.ok;
    } catch {
      return false;
    }
  }

  public async enhance(request: AiEnhancementRequest): Promise<AiEnhancementResponse> {
    const endpoint = request.endpoint || DEFAULT_MASTER_WAVE_CONFIG.aiBridgeEndpoint;
    if (!endpoint || typeof fetch === 'undefined') {
      throw new Error('AI Bridge endpoint unavailable in current environment');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const wav24 = encodeWavPcm24(request.channels, request.sampleRate, {
        loopStart: request.loopStart,
        loopEnd: request.loopEnd,
      });
      const headers: Record<string, string> = {
        'Content-Type': 'audio/wav',
        'X-Target-Sample-Rate': String(request.targetSampleRate),
        'X-Target-Loop-Sec': String(request.targetLoopDurationSec ?? 0),
        'X-Capabilities': request.capabilities.join(','),
      };
      if (request.noiseProfile) {
        headers['X-Noise-Profile'] = JSON.stringify(request.noiseProfile);
      }
      const authHeaders = bridgeClient.authHeaders(headers);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: authHeaders,
        body: wav24,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`AI Bridge returned HTTP ${res.status}`);
      }
      const outBuf = await res.arrayBuffer();
      const decoded = decodeWav(outBuf);
      return {
        channels: decoded.channels,
        sampleRate: decoded.sampleRate,
        loopStart: decoded.instrument?.loopStart,
        loopEnd: decoded.instrument?.loopEnd,
        providerName: res.headers.get('X-AI-Provider') || this.name,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

let customAiProvider: AudioEnhancementProvider | null = null;
const defaultHttpAiProvider = new HttpAiBridgeProvider();

export function registerAiEnhancementProvider(provider: AudioEnhancementProvider | null): void {
  customAiProvider = provider;
}

export function getActiveAiEnhancementProvider(): AudioEnhancementProvider {
  return customAiProvider ?? defaultHttpAiProvider;
}
