// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Universal Input Loader & DSP Conditioning
// ─────────────────────────────────────────────────────────

import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { readFileToExactBuffer } from './fsUtils.ts';
import { parseUniversalSamplerCapped } from '../../src/core/import/rawSamplerParsers.ts';
import { decodeAiff, decodeWav, encodeWavPcm16, transcodeAnyAudioToWavBuffer } from '../../src/core/dsp/WavDecoder.ts';
import { parseAbdbankPreset } from '../../src/core/abdbank/reader.ts';
import { isNeuronBankOrModelInput, parseNeuronBankOrModelToPreset } from '../../src/core/import/neuronBankImporter.ts';
import { applyConditioningToBuffers, type DspConditioningOptions } from './dspConditioning.ts';
import type { ParsedImportRegion, ParsedSamplerPreset } from '../../src/core/import/rawSamplerParsers.ts';

const AUDIO_EXTS = new Set(['.wav', '.wave', '.aif', '.aiff', '.flac', '.caf', '.ogg', '.mp3']);

/** Samples hermanos de un `.akp`: el RIFF APRG solo nombra el WAV, no lo contiene. */
function readSiblingAudio(dirPath: string): Map<string, Uint8Array> | undefined {
  const siblings = new Map<string, Uint8Array>();
  for (const entry of readdirSync(dirPath)) {
    if (AUDIO_EXTS.has(extname(entry).toLowerCase()))
      siblings.set(entry, new Uint8Array(readFileToExactBuffer(join(dirPath, entry))));
  }
  return siblings.size > 0 ? siblings : undefined;
}

export async function loadSamplerInput(
  filePath: string,
  programIndex = 0,
  dspOptions?: DspConditioningOptions,
  password?: string
): Promise<ParsedSamplerPreset> {
  const fileName = basename(filePath);
  const ext = extname(filePath).toLowerCase();
  const rawData = readFileToExactBuffer(filePath);
  const bytes = new Uint8Array(rawData);

  let preset: ParsedSamplerPreset;

  if (ext === '.abdbank') {
    preset = await parseAbdbankPreset(bytes, programIndex);
  } else if (isNeuronBankOrModelInput(fileName, rawData)) {
    preset = await parseNeuronBankOrModelToPreset(fileName, rawData);
  } else if (AUDIO_EXTS.has(ext)) {
    preset = await loadSingleAudioFileAsPreset(fileName, rawData);
  } else if (ext === '.exb') {
    const poolDir = join(dirname(filePath), 'SamplePool');
    let siblings: Map<string, Uint8Array> | undefined;
    if (existsSync(poolDir)) {
      siblings = new Map<string, Uint8Array>();
      for (const entry of readdirSync(poolDir)) {
        if (entry.toLowerCase().endsWith('.ebl')) {
          siblings.set(`SamplePool/${entry}`, new Uint8Array(readFileToExactBuffer(join(poolDir, entry))));
        }
      }
    }
    preset = await parseUniversalSamplerCapped(fileName, rawData, siblings, String(programIndex), undefined, password);
  } else if (ext === '.akp') {
    preset = await parseUniversalSamplerCapped(fileName, rawData, readSiblingAudio(dirname(filePath)),
      String(programIndex), undefined, password);
  } else {
    preset = await parseUniversalSamplerCapped(fileName, rawData, programIndex, undefined, undefined, password);
  }

  if (dspOptions && (dspOptions.autoLoop || dspOptions.detectPitch || dspOptions.normalize || dspOptions.dcBlock || dspOptions.trimSilence || dspOptions.autoSlice)) {
    preset.audioBuffers = applyConditioningToBuffers(
      preset.audioBuffers,
      preset.regions,
      dspOptions,
      decodeWav,
      encodeWavPcm16
    );
  }

  return preset;
}

async function loadSingleAudioFileAsPreset(fileName: string, data: ArrayBuffer): Promise<ParsedSamplerPreset> {
  let decoded;
  try {
    decoded = decodeWav(data);
  } catch {
    try {
      decoded = decodeAiff(data);
    } catch {
      const transcoded = await transcodeAnyAudioToWavBuffer(data, fileName);
      decoded = decodeWav(transcoded);
    }
  }

  const clean = fileName.replace(/\.[^/.]+$/, '');
  const wavBuf = encodeWavPcm16(decoded.channels, decoded.sampleRate);
  const sampleName = `${clean}.wav`;
  const audioBuffers = new Map<string, ArrayBuffer>([[sampleName, wavBuf]]);

  const region: ParsedImportRegion = {
    id: 'r_001',
    sampleName,
    samplePath: `samples/${sampleName}`,
    rootKey: 60,
    lowKey: 0,
    highKey: 127,
    lowVel: 1,
    highVel: 127,
    detuneCents: 0,
    volumeDb: 0,
    pan: 0,
    loopMode: 'no_loop',
    loopStart: 0,
    loopEnd: 0,
  };

  return {
    format: 'generic-wav' as unknown as ParsedSamplerPreset['format'],
    formatLabel: 'Linear Audio File',
    presetName: clean,
    modelName: clean,
    detectedCategory: 'Synth / Pads / Leads',
    suggestedParameterSet: 7,
    regions: [region],
    audioBuffers,
  };
}
