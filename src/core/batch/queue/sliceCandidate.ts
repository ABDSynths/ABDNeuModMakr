// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch AutoSlicer Candidate Helper
// ─────────────────────────────────────────────────────────

import { buildMidiFileBuffer, sliceAudioBuffer, type SlicerMode } from '../../dsp/AudioSlicerEngine.ts';
import { decompressRx2AudioCapped, isRx2Buffer } from '../../dsp/DwopDecompressor.ts';
import { decodeAiff, decodeWav, encodePcm16Wav } from '../../dsp/WavDecoder.ts';
import { fileExtension } from '../../pathUtils.ts';
import { createZone } from '../../sessionFactory.ts';
import type { MidiNote, Zone } from '../../types.ts';
import type { BatchConfig, BatchModelCandidate } from '../types.ts';

/**
 * Fase 25: Slices an audio loop into individual drum hits or chromatic notes,
 * generates standard 16-bit WAV samples, maps zones, and extracts MIDI groove pattern.
 */
export function sliceCandidateAudio(
  file: { name: string; buffer: ArrayBuffer },
  job: BatchModelCandidate,
  config: BatchConfig
): {
  zones: Zone[];
  sliceSamples: Map<string, ArrayBuffer>;
  midiBuffer: Uint8Array | null;
} {
  const rawSamples = new Map<string, ArrayBuffer>();
  const ext = fileExtension(file.name);
  const isRx2 = ext === 'rx2' || ext === 'rex' || isRx2Buffer(file.buffer);

  let pcm: Float32Array;
  let sampleRate = 44100;
  const detectedBpm = config.slicerBpm || 120;

  if (isRx2) {
    const rx2Res = decompressRx2AudioCapped(file.buffer, file.name);
    pcm = rx2Res.channels[0];
    sampleRate = rx2Res.sampleRate;
  } else {
    const decoded: { channels: Float32Array[]; sampleRate: number } =
      ext === 'aif' || ext === 'aiff' ? decodeAiff(file.buffer) : decodeWav(file.buffer);
    sampleRate = decoded.sampleRate;
    if (decoded.channels.length === 1) {
      pcm = decoded.channels[0];
    } else {
      pcm = new Float32Array(decoded.channels[0].length);
      const inv = 1 / decoded.channels.length;
      for (let i = 0; i < pcm.length; i++) {
        let sum = 0;
        for (let ch = 0; ch < decoded.channels.length; ch++) {
          sum += decoded.channels[ch][i];
        }
        pcm[i] = sum * inv;
      }
    }
  }

  const slicerMode: SlicerMode = (job.slicerProfile || config.slicerProfile || 'drums') as SlicerMode;
  const slicerRes = sliceAudioBuffer(pcm, sampleRate, {
    mode: slicerMode,
    sensitivity: config.slicerSensitivity ?? 70,
    silenceThresholdDb: -42,
    preRollMs: 3,
    postRollMs: 8,
    snapZeroCrossing: config.slicerSnapZeroCrossing ?? true,
    bpm: detectedBpm,
    gridDivision: '1/16',
    allowOverlap: false,
    chromaticBaseNote: 36,
  });

  const validSlices = slicerRes.slices.filter((s) => !s.isSilence);
  if (validSlices.length === 0) {
    throw new Error(`AutoSlicer could not detect any valid audio slices in "${file.name}".`);
  }

  const zones: Zone[] = [];
  validSlices.forEach((sl, idx) => {
    const sliceWavName = `${job.slug}_slice${String(idx + 1).padStart(2, '0')}.wav`;
    const wavBuffer = encodePcm16Wav(sl.pcm, sampleRate, {
      rootKey: sl.rootKey,
      lowKey: sl.lowKey,
      highKey: sl.highKey,
    });
    rawSamples.set(sliceWavName, wavBuffer);

    zones.push(
      createZone(
        sl.lowKey as MidiNote,
        sl.rootKey as MidiNote,
        sl.highKey as MidiNote,
        sliceWavName
      )
    );
  });

  let midiBuffer: Uint8Array | null = null;
  if (config.exportMidiPattern !== false) {
    midiBuffer = slicerRes.midiFileBuffer || buildMidiFileBuffer(validSlices, detectedBpm);
  }

  return {
    zones,
    sliceSamples: rawSamples,
    midiBuffer,
  };
}
