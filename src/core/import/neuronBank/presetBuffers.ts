// ─────────────────────────────────────────────────────────
// Neuron bank — buffers de audio del preset y resíntesis `.scape`/`.sphere`
// ─────────────────────────────────────────────────────────

import { encodeWavPcm16, resynthesizeNeuronModelSource } from '@abdsynths/shared/formats/neuron';
import type { NeuronParsedModel } from './types.ts';

export function toArrayBufferCopy(u8: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
}

/**
 * Devuelve la referencia a un WAV utilizable: reutiliza un sample ya cargado,
 * resintetiza el par `.scape`/`.sphere` o, en último término, genera un tono
 * armónico corto en `rootKey` para que el preflight tenga audio válido.
 */
export function createWavResolver(
  parsedModel: NeuronParsedModel,
  audioBuffers: Map<string, ArrayBuffer>
): (sourceRef: string | null | undefined, rootKey: number) => string {
  return (sourceRef, rootKey) => {
    const cleanRef = (sourceRef ?? '000001.scape').trim();
    if (audioBuffers.has(cleanRef)) return cleanRef;

    const wavRef = cleanRef.replace(/\.(scape|sphere)$/i, '.wav');
    if (audioBuffers.has(wavRef)) return wavRef;

    const idxMatch = /(\d+)/.exec(cleanRef);
    const srcIdx = idxMatch ? parseInt(idxMatch[1], 10) : 1;
    const scape = parsedModel.scapes.get(srcIdx);
    const sphere = parsedModel.spheres.get(srcIdx);

    let pcm: Float32Array;
    if (scape || sphere) {
      pcm = resynthesizeNeuronModelSource(sphere, scape, 44100, 0.2);
    } else {
      // Fallback: synthesize a short harmonic reference tone at rootKey so preflight has valid audio
      const freq = 440 * Math.pow(2, (rootKey - 69) / 12);
      const len = 22050;
      pcm = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        const env = Math.exp((-3.0 * i) / len);
        pcm[i] = 0.25 * env * Math.sin((2 * Math.PI * freq * i) / 44100);
      }
    }

    const wavBuf = encodeWavPcm16([pcm], 44100);
    audioBuffers.set(wavRef, wavBuf);
    return wavRef;
  };
}
