// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu Emax / Emax II binary layout (clean-room)
//
// Layout facts come from the local, read-only design note
// `_RESOURCES/convertidores/ConvertWithMoss-main/documentation/design/EMAX_FORMAT.md`.
// No ConvertWithMoss source, constants table or code is copied: this module
// re-derives the checks from the published format description.
// ─────────────────────────────────────────────────────────

/** 39-byte ASCII prefix written by EMXP in front of a bank inside `.EM1`/`.EM2`. */
export const EMAX_SIGNATURE = 'emaxutil v1.1 Fri Mar 19 13:31:05 1993\n';

/** Parameter memory (header + presets + sample directory), always present. */
export const EMAX_PARAM_BYTES = 0x7000;
/** Emax II sample memory: 0x100000 frames x 2 bytes = 2 MiB. */
export const EMAX_SAMPLE_BYTES = 0x200000;
/** Original Emax sample memory: 0x80000 frames x 1 byte = 512 KiB. */
export const EMAX1_SAMPLE_BYTES = 0x80000;
/** Full Emax II bank: parameter memory + sample memory. `.EB2`/`.EM2` may be trimmed. */
export const EMAX_BANK_BYTES = EMAX_PARAM_BYTES + EMAX_SAMPLE_BYTES;
/** First byte of the parameter heap, after the 200-byte preset pointer table. */
export const EMAX_FIRST_PRESET_CPU = 0x01ac;
/** CPU base of the 16-bit address space the bank is mapped into. */
export const CPU_BASE = 0x8000;
/** Highest sample-directory CPU address (entry 0); never changes. */
export const SAMPLE_DIR_TOP_CPU = 0xefe0;
/** One past the last possible directory entry; `0xF000 - lowest` gives the count. */
export const SAMPLE_DIR_END_CPU = 0xf000;
export const PRESET_SLOTS = 100;
export const SEQUENCE_SLOTS = 51;
export const KEY_ENTRIES = 88;
export const FIRST_MIDI_KEY = 21;
export const VOICE_BYTES = 32;
export const SAMPLE_DIR_ENTRY_BYTES = 32;
/** 100 presets x 88 keys x 2 voices is already generous; cap runaway banks. */
export const MAX_ZONES_LIMIT = 8192;
export const MAX_VOICES_PER_PRESET = 256;
export const MAX_SAMPLE_FRAMES = 0x100000;

export const EMAX_SAMPLE_RATES_HZ = [
  10000, 15625, 20000, 22050, 27778, 31250, 41667, 44100,
] as const;

/** Frame-count sentinel held by unused sequence slots. */
export const EMAX_1_FRAMES = 0x80000;
export const EMAX_2_FRAMES = 0x100000;

export type EmaxVariant = 'emax2' | 'emax';
export type EmaxPcmFormat = 'pcm16le' | 'companded_8bit';

export interface Emax2SampleInfo {
  index: number;
  /** Absolute byte offset of the first PCM frame in the source buffer. */
  byteOffset: number;
  startFrame: number;
  endFrame: number;
  frames: number;
  /** Loop points relative to the start of this sample, in frames. */
  loopStartFrame: number;
  loopEndFrame: number;
  releaseLoopStartFrame: number;
  releaseLoopEndFrame: number;
  loopEnabled: boolean;
  loopInRelease: boolean;
  rateIndex: number;
  sampleRateHz: number | null;
}

export interface Emax2Zone {
  id: string;
  presetName: string;
  presetSlot: number;
  keyLow: number;
  keyHigh: number;
  rootKey: number;
  lowVelocity: number;
  highVelocity: number;
  sampleIndex: number;
  audioFileName: string;
  detuneCents: number;
  nonTranspose: boolean;
  loopEnabled: boolean;
  loopStartFrame: number;
  loopEndFrame: number;
  sampleRateHz: number | null;
}

export interface Emax2Detection {
  /** Original buffer (a copy is only made when a non-zero-offset view is passed). */
  buffer: ArrayBuffer;
  view: DataView;
  /** Absolute offset of the bank header inside `buffer`. */
  bankOffset: number;
  /** Absolute offset of the EMXP signature, or -1 when the bank is raw/in a disk image. */
  signatureOffset: number;
  variant: EmaxVariant;
  pcmFormat: EmaxPcmFormat;
  bytesPerFrame: number;
  /** True when the sample area is shorter than a full 552,960-byte bank (`.EB2`-style trim). */
  trimmed: boolean;
  /** Offset of the first free parameter-heap byte, relative to the bank header. */
  heapAllocOffset: number;
  lowestSampleDirCpu: number;
  highestSampleDirCpu: number;
  sampleCount: number;
  sampleBytesUsed: number;
  presetCount: number;
  hasSamples: boolean;
}

export interface PresetRecord {
  name: string;
  slot: number;
  recordOffset: number;
  keyAreas: number;
  voiceCount: number;
  voiceTableOffset: number;
  voicesOffset: number;
  recordEndOffset: number;
}

export function normalizeBuffer(source: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (source instanceof ArrayBuffer) return source;
  if (source.byteOffset === 0 && source.byteLength === source.buffer.byteLength) {
    return source.buffer as ArrayBuffer;
  }
  return source.slice().buffer as ArrayBuffer;
}

export function ascii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const c = view.getUint8(offset + i);
    out += c === 0 ? ' ' : String.fromCharCode(c);
  }
  return out.trim();
}

export function findSignature(bytes: Uint8Array): number[] {
  const needle = new Uint8Array(EMAX_SIGNATURE.length);
  for (let i = 0; i < needle.length; i++) needle[i] = EMAX_SIGNATURE.charCodeAt(i);
  const hits: number[] = [];
  for (let i = 0; i + needle.length <= bytes.length; i++) {
    if (bytes[i] !== needle[0]) continue;
    let ok = true;
    for (let j = 1; j < needle.length; j++) {
      if (bytes[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      hits.push(i);
      if (hits.length >= 64) break;
    }
  }
  return hits;
}

/** A used sequence slot may contain a real sequence; unused ones hold a frame-count sentinel. */
export function isEmax2FrameCount(value: number): boolean {
  return value === EMAX_2_FRAMES ||
    (value > EMAX_2_FRAMES && value <= 0x1000000 && value % 0x10000 === 0);
}

export function sampleCountFromLowest(lowest: number): number {
  return (SAMPLE_DIR_END_CPU - lowest) / SAMPLE_DIR_ENTRY_BYTES;
}

/** Bit N of the packed voice stream is bit N%8 of byte floor(N/8). */
export function readVoiceBits(view: DataView, voiceOffset: number, bitStart: number, width: number): number {
  let value = 0;
  for (let i = 0; i < width; i++) {
    const bit = bitStart + i;
    const byte = view.getUint8(voiceOffset + Math.floor(bit / 8));
    value += (Math.floor(byte / 2 ** (bit % 8)) % 2) * 2 ** i;
  }
  return value;
}

export function signedBits(value: number, width: number): number {
  const sign = 1 << (width - 1);
  return value >= sign ? value - (sign << 1) : value;
}
