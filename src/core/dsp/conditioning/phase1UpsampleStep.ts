import { bridgeClient } from '../../bridge/BridgeClient.ts';
import type { AiAssistanceConfig } from '../../types.ts';
import { promoteBufferToMasterWave } from '../MasterWaveEnhancer.ts';
import { decodeWav, encodePcm16Wav, encodeWavPcm24 } from '../WavDecoder.ts';

export function toPlainArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function runStep7UpsampleMasterWave(params: {
  sampleName: string;
  decoded: ReturnType<typeof decodeWav>;
  working: Float32Array;
  sr: number;
  isDrum: boolean;
  bridgeOnline: boolean;
  aiConfig?: AiAssistanceConfig | null;
}): Promise<{
  working: Float32Array;
  sr: number;
  masterWaveOutputBuffer: ArrayBuffer | null;
  modified: boolean;
}> {
  const { sampleName, decoded, isDrum, bridgeOnline, aiConfig } = params;
  let { working, sr } = params;
  let masterWaveOutputBuffer: ArrayBuffer | null = null;
  let upsampledViaAi = false;
  let modified = false;

  const encodeInput = () =>
    decoded.channels.length > 1
      ? encodeWavPcm24(decoded.channels, sr, decoded.instrument)
      : encodePcm16Wav(working, sr, decoded.instrument);

  if (aiConfig?.enabled && aiConfig.masterWave === 'ai' && bridgeOnline) {
    try {
      const enhanced = await bridgeClient.enhanceAudio(new Uint8Array(encodeInput()), {
        targetSampleRate: 96000,
        capabilities: ['resample-96k', 'harmonic-bwe'],
      });
      const aiBuf = toPlainArrayBuffer(enhanced);
      const aiDec = decodeWav(aiBuf);
      if (aiDec.mono && aiDec.mono.length > 64) {
        working = new Float32Array(aiDec.mono);
        sr = aiDec.sampleRate;
        masterWaveOutputBuffer = aiBuf;
        upsampledViaAi = true;
        modified = true;
      }
    } catch {
      // Fallback to DSP Master Wave promotion
    }
  }

  if (!upsampledViaAi) {
    try {
      const promoted = await promoteBufferToMasterWave(encodeInput(), sampleName, 'zone-cond', {
        promotionMethod: 'dsp-enhanced',
        channelLayout: 'original',
        targetSampleRate: 96000,
        targetBitDepth: 24,
        minLoopDurationSec: isDrum ? 0 : 3.0,
        enableBandwidthExtension: true,
        enableDenoiseGate: false,
      });
      if (promoted.channels.length > 0 && promoted.channels[0].length > 0) {
        working = new Float32Array(promoted.channels[0]);
        sr = promoted.result.masterSampleRate;
        masterWaveOutputBuffer = encodeWavPcm24(
          promoted.channels,
          promoted.result.masterSampleRate,
          decoded.instrument
        );
        modified = true;
      }
    } catch {
      // Fallback: keep current working buffer if promotion fails
    }
  }

  return { working, sr, masterWaveOutputBuffer, modified };
}
