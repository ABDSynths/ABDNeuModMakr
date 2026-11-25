// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Stage 3 (De-Esser, DeepFilterNet / Spectral Denoise)
// ─────────────────────────────────────────────────────────

import { reduceNoiseWithProfile } from '@abdsynths/shared/dsp/take/NoiseReductionDsp.ts';
import { computeNoiseProfile, dcBlock } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { yieldToUI } from '../../asyncUtils.ts';
import { bridgeClient } from '../../bridge/BridgeClient.ts';
import { applyDynamicBandDeEsserDsp } from '../../dsp/PipelineConditioningSteps.ts';
import { decodeWav, encodePcm16Wav } from '../../dsp/WavDecoder.ts';
import type { PipelineChecklistSelection } from '../../types.ts';
import type { BatchConfig } from '../types.ts';
import type { BatchQueueRuntimeHost, StagedJobWorkspace } from './types.ts';

export async function runStage3Denoise(
  host: BatchQueueRuntimeHost,
  activeWorkspaces: StagedJobWorkspace[],
  config: BatchConfig,
  checklist: PipelineChecklistSelection
): Promise<boolean> {
  const aiCfg = config.aiConfig;
  const runDeEsser = Boolean(checklist.steps.deEsser);
  const runDenoise = checklist.steps.denoise !== false;
  const denoiseMode = !runDenoise ? 'bypass' : aiCfg?.enabled ? (aiCfg.denoise ?? 'dsp') : 'dsp';

  const label3 =
    denoiseMode === 'ai' && bridgeClient.isConnected()
      ? 'Stage 3/5: De-Esser + Reducción de Ruido IA (DeepFilterNet 3 en memoria para todo el lote)'
      : denoiseMode === 'dsp' || runDeEsser
        ? 'Stage 3/5: De-Esser + Denoise Espectral y Filtro DC/Hum (Lote completo)'
        : 'Stage 3/5: Denoise en Bypass (Audio directo)';
  host.setStage(3, label3);
  host.emit('stage-start', { stage: 3, label: label3 });

  for (const ws of activeWorkspaces) {
    if (ws.job.status === 'failed') continue;
    if (!(await host.waitIfPaused())) return false;
    host.setCurrentIndex(ws.index);

    if (runDeEsser || denoiseMode !== 'bypass') {
      for (const [sName, buf] of Array.from(ws.rawSamples.entries())) {
        if (sName.endsWith('.mid')) continue;
        try {
          let currentBuf = buf;
          if (runDeEsser) {
            const dec = decodeWav(currentBuf);
            if (dec.mono && dec.mono.length > 64) {
              const deEssed = applyDynamicBandDeEsserDsp(dec.mono, dec.sampleRate);
              currentBuf = encodePcm16Wav(deEssed, dec.sampleRate, dec.instrument);
              ws.rawSamples.set(sName, currentBuf);
            }
          }
          if (denoiseMode === 'ai' && bridgeClient.isConnected()) {
            const enhanced = await bridgeClient.enhanceAudio(new Uint8Array(currentBuf), {
              targetSampleRate: 44100,
              capabilities: ['spectral-denoise', 'deepfilter'],
            });
            ws.rawSamples.set(
              sName,
              enhanced.buffer.slice(enhanced.byteOffset, enhanced.byteOffset + enhanced.byteLength) as ArrayBuffer
            );
          } else if (denoiseMode === 'dsp') {
            const decoded = decodeWav(currentBuf);
            if (decoded.mono && decoded.mono.length > 256) {
              const winLen = Math.min(decoded.mono.length, Math.max(256, Math.round(decoded.sampleRate * 0.1)));
              const np = computeNoiseProfile(decoded.mono.subarray(0, winLen), decoded.sampleRate);
              const cleaned = reduceNoiseWithProfile(
                dcBlock(decoded.mono, decoded.sampleRate),
                decoded.sampleRate,
                np,
                { reductionDb: 9, removeHum: true }
              );
              ws.rawSamples.set(sName, encodePcm16Wav(cleaned, decoded.sampleRate, decoded.instrument));
            }
          }
        } catch {
          // preserve original buffer if sample cannot be decoded as standard WAV
        }
      }
    }
    ws.job.progressPct = 50;
    host.emit('progress', host.getProgressState());
    await yieldToUI(5);
  }

  if (denoiseMode === 'ai') {
    await host.flushStageVramIfEnabled(config);
  }
  host.emit('stage-complete', { stage: 3 });
  return true;
}
