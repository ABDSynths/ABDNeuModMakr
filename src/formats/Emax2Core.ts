// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu Emax / Emax II bank header validation
//
// Every field is checked against the real buffer before it is read
// (fail-closed). `0x0D0` is the preset selected at save time, not a
// preset count: all 100 slots are inspected instead of trusting it.
// ─────────────────────────────────────────────────────────

import {
  ascii,
  CPU_BASE,
  EMAX_1_FRAMES,
  EMAX1_SAMPLE_BYTES,
  EMAX_FIRST_PRESET_CPU,
  EMAX_PARAM_BYTES,
  EMAX_SAMPLE_BYTES,
  EMAX_SIGNATURE,
  findSignature,
  isEmax2FrameCount,
  KEY_ENTRIES,
  MAX_VOICES_PER_PRESET,
  normalizeBuffer,
  PRESET_SLOTS,
  sampleCountFromLowest,
  SAMPLE_DIR_END_CPU,
  SAMPLE_DIR_ENTRY_BYTES,
  SAMPLE_DIR_TOP_CPU,
  SEQUENCE_SLOTS,
  VOICE_BYTES,
  type Emax2Detection,
  type EmaxPcmFormat,
  type EmaxVariant,
  type PresetRecord,
} from './Emax2Layout.ts';

export * from './Emax2Layout.ts';

/**
 * Structural validation of one preset slot. Damaged slots (documented in the
 * format note) are skipped by callers instead of aborting a whole bank.
 */
export function readPresetRecord(
  view: DataView,
  bankOffset: number,
  slot: number,
  sampleCount: number
): PresetRecord | null {
  const cpu = view.getUint16(bankOffset + slot * 2, true);
  // The sample directory grows downwards; no preset record may overlap it.
  const dirStartCpu = SAMPLE_DIR_END_CPU - SAMPLE_DIR_ENTRY_BYTES * sampleCount;
  if (cpu < EMAX_FIRST_PRESET_CPU || cpu >= dirStartCpu) return null;
  const offset = bankOffset + cpu - CPU_BASE;
  const paramEnd = bankOffset + dirStartCpu - CPU_BASE;
  if (offset + 124 > paramEnd) return null;

  const firstName = view.getUint8(offset);
  if (firstName < 0x20 || firstName > 0x7e) return null;
  const keyAreas = view.getUint8(offset + 0x23);
  if (keyAreas < 1 || keyAreas > KEY_ENTRIES) return null;

  const voiceTableOffset = offset + 0x7c;
  if (voiceTableOffset + 4 * keyAreas + VOICE_BYTES > paramEnd) return null;

  let maxVoice = -1;
  for (let i = 0; i < keyAreas; i++) {
    const mode = view.getUint8(voiceTableOffset + i * 4);
    const primary = view.getUint8(voiceTableOffset + i * 4 + 2);
    const secondary = view.getUint8(voiceTableOffset + i * 4 + 3);
    if (primary > maxVoice) maxVoice = primary;
    if ((mode & 0x10) !== 0 && secondary !== 0xff && secondary > maxVoice) maxVoice = secondary;
  }
  if (maxVoice < 0) return null;
  const voiceCount = maxVoice + 1;
  if (voiceCount > MAX_VOICES_PER_PRESET) return null;

  const voicesOffset = voiceTableOffset + 4 * keyAreas;
  const recordEndOffset = voicesOffset + VOICE_BYTES * voiceCount;
  if (recordEndOffset > paramEnd) return null;

  for (let k = 0; k < KEY_ENTRIES; k++) {
    const entry = view.getUint8(offset + 0x24 + k);
    if (entry !== 0xff && entry >= keyAreas) return null;
  }
  for (let v = 0; v < voiceCount; v++) {
    const voiceOffset = voicesOffset + v * VOICE_BYTES;
    if (view.getUint8(voiceOffset + 12) >= KEY_ENTRIES) return null;
    if (view.getUint8(voiceOffset + 13) >= sampleCount) return null;
  }

  return {
    name: ascii(view, offset, 12) || `Preset_${slot}`,
    slot,
    recordOffset: offset,
    keyAreas,
    voiceCount,
    voiceTableOffset,
    voicesOffset,
    recordEndOffset,
  };
}

/** Empty slots point just past the last record, each one byte above the previous. */
export function hasUnusedPointerPattern(view: DataView, bankOffset: number): boolean {
  let consecutive = 0;
  let prev = view.getUint16(bankOffset, true);
  for (let i = 1; i < PRESET_SLOTS; i++) {
    const cur = view.getUint16(bankOffset + i * 2, true);
    if (cur === prev + 1) consecutive++;
    prev = cur;
  }
  return consecutive >= 90;
}

export function headerAt(view: DataView, bankOffset: number): {
  variant: EmaxVariant;
  pcmFormat: EmaxPcmFormat;
  bytesPerFrame: number;
  heap: number;
  lowest: number;
  highest: number;
  sampleCount: number;
  sampleBytesUsed: number;
  presetCount: number;
} | null {
  const total = view.byteLength;
  if (bankOffset < 0 || bankOffset + EMAX_PARAM_BYTES > total) return null;

  if (view.getUint16(bankOffset + 0xca, true) !== 0) return null;
  if (view.getUint32(bankOffset + 0xcc, true) !== 1) return null;

  // Every pointer in parameter memory is a CPU address; normalize the heap
  // pointer the same way preset pointers are normalized below.
  const heapCpu = view.getUint16(bankOffset + 0xc8, true);
  const heap = heapCpu - CPU_BASE;
  if (heap < EMAX_FIRST_PRESET_CPU || heap > 0x7000) return null;
  const lowest = view.getUint32(bankOffset + 0x1a0, true);
  const highest = view.getUint32(bankOffset + 0x1a4, true);
  if (highest !== SAMPLE_DIR_TOP_CPU) return null;
  // Entry n lives at CPU 0xEFE0 - 32*n: with 2 samples the LOWEST address is
  // 0xEFC0, not 0xEFE0. Only the parameter-memory bounds are fixed.
  if (lowest <= CPU_BASE || lowest > SAMPLE_DIR_END_CPU) return null;
  if ((SAMPLE_DIR_END_CPU - lowest) % SAMPLE_DIR_ENTRY_BYTES !== 0) return null;
  const sampleCount = sampleCountFromLowest(lowest);
  if (sampleCount > EMAX_PARAM_BYTES / SAMPLE_DIR_ENTRY_BYTES) return null;

  let emax2Slots = 0;
  let emax1Slots = 0;
  for (let i = 0; i < SEQUENCE_SLOTS; i++) {
    const value = view.getUint32(bankOffset + 0xd4 + i * 4, true);
    if (isEmax2FrameCount(value)) emax2Slots++;
    else if (value === EMAX_1_FRAMES) emax1Slots++;
  }
  if (emax2Slots < 26 && emax1Slots < 26) return null;
  const variant: EmaxVariant = emax2Slots >= emax1Slots ? 'emax2' : 'emax';
  const bytesPerFrame = variant === 'emax2' ? 2 : 1;

  const sampleBytesUsed = view.getUint32(bankOffset + 0x1a8, true);
  if (sampleBytesUsed > EMAX_SAMPLE_BYTES) return null;
  if (sampleBytesUsed > total - (bankOffset + EMAX_PARAM_BYTES)) return null;

  const dirStartCpu = SAMPLE_DIR_END_CPU - SAMPLE_DIR_ENTRY_BYTES * sampleCount;
  for (let i = 0; i < PRESET_SLOTS; i++) {
    const ptr = view.getUint16(bankOffset + i * 2, true);
    if (ptr < EMAX_FIRST_PRESET_CPU || ptr >= dirStartCpu) return null;
  }

  let presetCount = 0;
  for (let i = 0; i < PRESET_SLOTS; i++) {
    if (readPresetRecord(view, bankOffset, i, sampleCount)) presetCount++;
  }
  if (presetCount === 0 && !hasUnusedPointerPattern(view, bankOffset)) return null;

  return {
    variant,
    pcmFormat: variant === 'emax2' ? 'pcm16le' : 'companded_8bit',
    bytesPerFrame,
    heap,
    lowest,
    highest,
    sampleCount,
    sampleBytesUsed,
    presetCount,
  };
}

/**
 * Finds the first structurally valid bank. Recognizes the 39-byte EMXP
 * signature, a raw bank, and banks embedded in `.IMG`/`.HFE`/`.ISO` images.
 * Returns `null` for operating-system-only images such as a bare `.EMX`.
 */
export function detectEmax2Bank(source: ArrayBuffer | Uint8Array): Emax2Detection | null {
  const buffer = normalizeBuffer(source);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.byteLength < EMAX_PARAM_BYTES) return null;

  // Fast reject for text definitions (XML/JSON/INI): an Emax II bank is
  // binary, so a buffer whose first significant byte is a text opener can
  // never be one. Avoids scanning megabytes of `.dspreset`/`.nki`-XML.
  let first = 0;
  while (first < bytes.byteLength && (bytes[first] === 0x20 || bytes[first] === 0x09 || bytes[first] === 0x0a || bytes[first] === 0x0d)) first++;
  if (first < bytes.byteLength && (bytes[first] === 0x3c || bytes[first] === 0x7b || bytes[first] === 0x5b)) return null;

  const candidates: number[] = [];
  for (const hit of findSignature(bytes)) {
    candidates.push(hit + EMAX_SIGNATURE.length);
  }
  // Raw banks and disk images: header alone, no signature. Step 2 because all
  // bank pointers are 16-bit aligned; the OS-only images fail the field checks.
  const rawScanLimit = Math.min(bytes.byteLength, (EMAX_PARAM_BYTES + EMAX_SAMPLE_BYTES) * 2);
  for (let offset = 0; offset + EMAX_PARAM_BYTES <= rawScanLimit; offset += 2) {
    if (view.getUint32(offset + 0x1a4, true) !== SAMPLE_DIR_TOP_CPU) continue;
    if (view.getUint16(offset + 0xca, true) !== 0) continue;
    if (view.getUint32(offset + 0xcc, true) !== 1) continue;
    candidates.push(offset);
    if (candidates.length >= 128) break;
  }

  for (const bankOffset of candidates) {
    const header = headerAt(view, bankOffset);
    if (!header) continue;
    const sigOffset = bankOffset - EMAX_SIGNATURE.length;
    const signatureOffset =
      sigOffset >= 0 && ascii(view, sigOffset, EMAX_SIGNATURE.length) === EMAX_SIGNATURE.trimEnd()
        ? sigOffset
        : -1;
    return {
      buffer,
      view,
      bankOffset,
      signatureOffset,
      variant: header.variant,
      pcmFormat: header.pcmFormat,
      bytesPerFrame: header.bytesPerFrame,
      trimmed: bytes.byteLength - (bankOffset + EMAX_PARAM_BYTES) <
        (header.variant === 'emax2' ? EMAX_SAMPLE_BYTES : EMAX1_SAMPLE_BYTES),
      heapAllocOffset: header.heap,
      lowestSampleDirCpu: header.lowest,
      highestSampleDirCpu: header.highest,
      sampleCount: header.sampleCount,
      sampleBytesUsed: header.sampleBytesUsed,
      presetCount: header.presetCount,
      hasSamples: header.sampleCount > 0 && header.sampleBytesUsed > 0,
    };
  }
  return null;
}
