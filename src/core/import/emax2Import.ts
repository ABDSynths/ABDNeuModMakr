// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Emax II intake adapter
//
// Converts a detected Emax II bank into the SFZ + WAV payload pair already
// consumed by `importSfzText` / `importSf2SfzFiles`. No second import pipeline
// is introduced here. The 16-bit little-endian PCM frames are copied verbatim
// into mono RIFF/WAVE files, so the audio stays byte-identical to the bank.
// ─────────────────────────────────────────────────────────

import type { AudioFilePayload } from '@abdsynths/shared/formats/sampler/SamplerTypes.ts';

import {
  detectEmax2Bank,
  listEmax2Zones,
  readEmax2SampleInfo,
  type Emax2Detection,
  type Emax2Zone,
} from '../../formats/Emax2Detector.ts';
import type { SfzImportOptions } from '../../formats/SfzParser.ts';
import type { Session } from '../types.ts';
import type { PipelineContext } from '../pipeline/types.ts';
import { importSfzText } from '../pipeline/importOps.ts';

export interface Emax2ImportBundle {
  format: 'emax2_disk';
  sourceName: string;
  sfzFileName: string;
  sfzText: string;
  audioFiles: AudioFilePayload[];
  zones: Emax2Zone[];
  detection: Emax2Detection;
  warnings: string[];
}

/** External, offline-only fallback. Never spawned by this module. */
export const EMAX2_EXTERNAL_CONVERTER = {
  executable: 'ConvertWithMossCLI.exe',
  detectorId: 'emax',
  destinationId: 'sfz',
  baseArgs: ['-s', 'emax', '-d', 'sfz', '-f'] as const,
  note:
    'Optional converter for damaged/companded Emax banks. Run it offline with your own locally installed binary; ABDNeuModMakr neither bundles nor redistributes it. Confirm the detector/creator IDs with -h for your installed version.',
} as const;

/** Command tokens for the external tool. The caller owns process execution; we only build argv. */
export function buildEmax2ExternalConvertCommand(
  inputPath: string,
  outputFolder: string
): string[] {
  return [...EMAX2_EXTERNAL_CONVERTER.baseArgs, inputPath, outputFolder];
}

interface WavInstrument {
  rootKey: number;
  lowKey: number;
  highKey: number;
  lowVelocity: number;
  highVelocity: number;
  hasLoop: boolean;
  loopStart: number;
  loopEnd: number;
}

/** Exact PCM16 mono WAV encoder: frames are copied as bytes, never float-rounded. */
function encodePcm16MonoWav(
  pcm16Le: Uint8Array,
  sampleRate: number,
  instrument: WavInstrument
): ArrayBuffer {
  const dataBytes = pcm16Le.byteLength;
  if (dataBytes === 0 || dataBytes % 2 !== 0) throw new Error('Emax2: invalid PCM frame count');
  const instBytes = 16;
  const smplBytes = instrument.hasLoop ? 8 + 60 : 0;
  const buffer = new ArrayBuffer(44 + dataBytes + instBytes + smplBytes);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const writeAscii = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes + instBytes + smplBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);
  bytes.set(pcm16Le, 44);

  let ptr = 44 + dataBytes;
  writeAscii(ptr, 'inst');
  view.setUint32(ptr + 4, 7, true);
  view.setUint8(ptr + 8, Math.max(0, Math.min(127, instrument.rootKey)));
  view.setInt8(ptr + 9, 0); // detune lives in the SFZ `tune` opcode
  view.setInt8(ptr + 10, 0);
  view.setUint8(ptr + 11, Math.max(0, Math.min(127, instrument.lowKey)));
  view.setUint8(ptr + 12, Math.max(0, Math.min(127, instrument.highKey)));
  view.setUint8(ptr + 13, Math.max(1, Math.min(127, instrument.lowVelocity)));
  view.setUint8(ptr + 14, Math.max(1, Math.min(127, instrument.highVelocity)));
  view.setUint8(ptr + 15, 0);
  ptr += instBytes;

  if (instrument.hasLoop) {
    writeAscii(ptr, 'smpl');
    view.setUint32(ptr + 4, 60, true);
    const p = ptr + 8;
    view.setUint32(p + 0, 0, true);
    view.setUint32(p + 4, 0, true);
    view.setUint32(p + 8, Math.round(1_000_000_000 / sampleRate), true);
    view.setUint32(p + 12, Math.max(0, Math.min(127, instrument.rootKey)), true);
    view.setUint32(p + 16, 0, true);
    view.setUint32(p + 20, 0, true);
    view.setUint32(p + 24, 0, true);
    view.setUint32(p + 28, 1, true); // one sample loop
    view.setUint32(p + 32, 0, true);
    view.setUint32(p + 36, 0, true);
    view.setUint32(p + 40, 0, true);
    view.setUint32(p + 44, Math.max(0, Math.round(instrument.loopStart)), true);
    view.setUint32(p + 48, Math.min(pcm16Le.length / 2 - 1, Math.round(instrument.loopEnd)), true);
    view.setUint32(p + 52, 0, true);
    view.setUint32(p + 56, 0, true);
  }
  return buffer;
}

function clampMidi(value: number): number {
  return Math.max(0, Math.min(127, Math.round(value)));
}

function zoneToSfz(zone: Emax2Zone): string {
  const lines = [
    '<region>',
    `sample=${zone.audioFileName}`,
    `lokey=${clampMidi(zone.keyLow)}`,
    `hikey=${clampMidi(zone.keyHigh)}`,
    `pitch_keycenter=${clampMidi(zone.rootKey)}`,
    `lovel=${clampMidi(zone.lowVelocity) || 1}`,
    `hivel=${clampMidi(zone.highVelocity) || 127}`,
    `pitch_keytrack=${zone.nonTranspose ? 0 : 100}`,
  ];
  const tune = Math.max(-99, Math.min(99, Math.round(zone.detuneCents)));
  if (tune !== 0) lines.push(`tune=${tune}`);
  if (zone.loopEnabled && zone.loopEndFrame > zone.loopStartFrame) {
    lines.push('loop_mode=loop_continuous');
    lines.push(`loop_start=${zone.loopStartFrame}`);
    lines.push(`loop_end=${zone.loopEndFrame}`);
  } else {
    lines.push('loop_mode=one_shot');
  }
  return lines.join('\n');
}

/**
 * Builds the existing-pipeline payload for one Emax II bank.
 *
 * Throws for OS-only images, empty banks, and 8-bit companded Emax banks:
 * those need the external offline converter instead of lossless byte copying.
 */
export function buildEmax2ImportBundle(
  source: ArrayBuffer | Uint8Array,
  sourceName = 'EmaxII.em2',
  detectionOverride?: Emax2Detection,
): Emax2ImportBundle {
  const detection = detectionOverride ?? detectEmax2Bank(source);
  if (!detection) {
    throw new Error(
      `Emax2: no valid bank header found in "${sourceName}" (.EMX may be the operating system, not a bank)`
    );
  }
  if (!detection.hasSamples) {
    throw new Error(`Emax2: bank "${sourceName}" has no samples (sampleBytesUsed=0)`);
  }
  if (detection.variant !== 'emax2' || detection.pcmFormat !== 'pcm16le') {
    throw new Error(
      'Emax2: 8-bit companded Emax audio is not bit-extractable here; run the external offline converter'
    );
  }

  const allZones = listEmax2Zones(detection);
  const zones = allZones.filter((z) => z.sampleRateHz !== null);
  const warnings: string[] = [];
  if (zones.length !== allZones.length) {
    warnings.push(`Skipped ${allZones.length - zones.length} zone(s) with an unknown sample rate index`);
  }
  if (zones.length === 0) throw new Error(`Emax2: bank "${sourceName}" produced no importable zones`);

  const audioFiles: AudioFilePayload[] = [];
  const seenNames = new Set<string>();
  for (const zone of zones) {
    if (seenNames.has(zone.audioFileName)) continue;
    const sample = readEmax2SampleInfo(detection, zone.sampleIndex);
    const sampleRateHz = zone.sampleRateHz;
    if (!sample || sampleRateHz === null) continue;
    const pcm = new Uint8Array(sample.frames * 2);
    pcm.set(new Uint8Array(detection.buffer, sample.byteOffset, sample.frames * 2));
    const hasLoop = zone.loopEnabled && zone.loopEndFrame > zone.loopStartFrame;
    const buffer = encodePcm16MonoWav(pcm, sampleRateHz, {
      rootKey: zone.rootKey,
      lowKey: zone.keyLow,
      highKey: zone.keyHigh,
      lowVelocity: zone.lowVelocity,
      highVelocity: zone.highVelocity,
      hasLoop,
      loopStart: zone.loopStartFrame,
      loopEnd: zone.loopEndFrame,
    });
    seenNames.add(zone.audioFileName);
    audioFiles.push({ name: zone.audioFileName, buffer });
  }
  if (audioFiles.length === 0) throw new Error(`Emax2: no PCM samples could be extracted from "${sourceName}"`);

  const sfzFileName = `${sourceName.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_') || 'emax2'}.sfz`;
  // A filename is untrusted: never let a newline escape the comment and inject SFZ opcodes.
  const safeSourceName = sourceName.replace(/[\r\n]+/g, ' ').slice(0, 120);
  const sfzText = [
    `// ABDNeuModMakr Emax II intake: ${safeSourceName}`,
    `// ${detection.sampleCount} sample(s), ${detection.presetCount} preset(s), PCM16LE byte-exact`,
    ...zones.map(zoneToSfz),
    '',
  ].join('\n');

  return {
    format: 'emax2_disk',
    sourceName,
    sfzFileName,
    sfzText,
    audioFiles,
    zones,
    detection,
    warnings,
  };
}

/** Encodes SFZ text as an ArrayBuffer for callers that need a binary payload. */
export function encodeSfzTextBuffer(sfzText: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(sfzText);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * End-to-end intake: build the SFZ + WAV bundle and hand it to the existing
 * `importSfzText` pipeline. No second import path is introduced.
 */
export async function importEmax2Bank(
  ctx: PipelineContext,
  source: ArrayBuffer | Uint8Array,
  sourceName = 'EmaxII.em2',
  options?: SfzImportOptions,
): Promise<Session> {
  const bundle = buildEmax2ImportBundle(source, sourceName);
  return importSfzText(ctx, bundle.sfzText, bundle.sfzFileName, bundle.audioFiles, options);
}
