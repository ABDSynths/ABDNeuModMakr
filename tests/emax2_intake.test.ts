// ABDNeuModMakr — Emax II intake contract (clean-room detector + SFZ/WAV route); fixtures are synthesized in memory.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { findFormatEntry } from '../cli/schema/formatCatalog.ts';
import {
  EMAX_BANK_BYTES,
  EMAX_PARAM_BYTES,
  EMAX_SIGNATURE,
  describeEmax2Bank,
  detectEmax2Bank,
  listEmax2Zones,
} from '../src/formats/Emax2Detector.ts';
import {
  buildEmax2ExternalConvertCommand,
  buildEmax2ImportBundle,
  encodeSfzTextBuffer,
} from '../src/core/import/emax2Import.ts';
import { decodeWav } from '../src/core/dsp/WavDecoder.ts';
import { importSfzToNativeCapped } from '../src/formats/SfzParser.ts';

const PARAM_BYTES = EMAX_PARAM_BYTES;
const BANK_BYTES = EMAX_BANK_BYTES;
const FIRST_PRESET_CPU = 0x81ac;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

function writeSampleDirEntry(
  view: DataView, offset: number, start: number, end: number,
  loopStart: number, loopEnd: number, flags: number, rateIndex: number
): void {
  view.setUint32(offset + 4, start, true);
  view.setUint32(offset + 8, end, true);
  view.setUint32(offset + 12, loopStart, true);
  view.setUint32(offset + 16, loopEnd, true);
  view.setUint32(offset + 20, start, true);
  view.setUint32(offset + 24, end, true);
  view.setUint8(offset + 28, flags);
  view.setUint8(offset + 29, rateIndex);
}

/** Two-sample, two-key-area Emax II bank with (optionally) the EMXP signature. */
function makeEmax2Bank(options: { signature?: boolean; withSamples?: boolean } = {}): ArrayBuffer {
  const signature = options.signature !== false;
  const withSamples = options.withSamples !== false;
  const prefix = signature ? EMAX_SIGNATURE.length : 0;
  const data = new Uint8Array(prefix + BANK_BYTES);
  const view = new DataView(data.buffer);
  const base = prefix;

  if (signature) writeAscii(view, 0, EMAX_SIGNATURE);

  // 100 slots: one used preset, the rest follow EMXP's +1 unused convention.
  for (let i = 0; i < 100; i++) view.setUint16(base + i * 2, FIRST_PRESET_CPU + i, true);

  const rec = base + 0x1ac;
  writeAscii(view, rec, 'Test Piano');
  view.setUint8(rec + 0x23, 2); // two key areas
  for (let k = 0; k < 88; k++) {
    view.setUint8(rec + 0x24 + k, k < 40 ? 0 : k < 80 ? 1 : 0xff);
  }
  const voiceTable = rec + 0x7c;
  view.setUint8(voiceTable + 0, 0x00); view.setUint8(voiceTable + 2, 0); view.setUint8(voiceTable + 3, 0xff);
  view.setUint8(voiceTable + 4, 0x00); view.setUint8(voiceTable + 6, 1); view.setUint8(voiceTable + 7, 0xff);

  const voices = voiceTable + 8;
  view.setUint8(voices + 12, 60); view.setUint8(voices + 13, 0);
  view.setUint8(voices + 32 + 12, 48); view.setUint8(voices + 32 + 13, 1);

  view.setUint16(base + 0xc8, 0x8270, true); view.setUint16(base + 0xca, 0, true);
  view.setUint32(base + 0xcc, 1, true); view.setUint32(base + 0xd0, 0, true);
  for (let i = 0; i < 51; i++) view.setUint32(base + 0xd4 + i * 4, 0x100000, true);

  view.setUint32(base + 0x1a0, withSamples ? 0xefc0 : 0xf000, true);
  view.setUint32(base + 0x1a4, 0xefe0, true);
  view.setUint32(base + 0x1a8, withSamples ? 64 : 0, true);

  writeSampleDirEntry(view, base + 0x6fe0, 0, 16, 4, 14, 0x01, 7); // 44100 Hz, loop on
  writeSampleDirEntry(view, base + 0x6fc0, 16, 32, 16, 30, 0x00, 4); // 27778 Hz

  for (let i = 0; i < 32; i++) {
    view.setInt16(base + PARAM_BYTES + i * 2, (i + 1) * 1000, true);
  }
  return data.buffer;
}

/** OS-only image: right size and extension, but no self-checking bank header. */
function makeEmxOsOnly(): ArrayBuffer {
  const data = new Uint8Array(266_240);
  const view = new DataView(data.buffer);
  writeAscii(view, 0, 'Emax II rev 2.14 OS');
  for (let i = 0; i < 51; i++) view.setUint32(0xd4 + i * 4, 0x100000, true);
  return data.buffer;
}

function wavDataBytes(buffer: ArrayBuffer): Uint8Array {
  const view = new DataView(buffer);
  assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), 'RIFF');
  let pos = 12;
  while (pos + 8 <= buffer.byteLength) {
    const id = String.fromCharCode(view.getUint8(pos), view.getUint8(pos + 1), view.getUint8(pos + 2), view.getUint8(pos + 3));
    const size = view.getUint32(pos + 4, true);
    if (id === 'data') return new Uint8Array(buffer, pos + 8, size);
    pos += 8 + size + (size & 1);
  }
  throw new Error('no data chunk');
}

describe('Emax II intake', () => {
  it('catalog declares emax2_disk without breaking existing lookups', () => {
    const entry = findFormatEntry('emax2_disk');
    assert.ok(entry, 'emax2_disk must be in the single format catalog');
    assert.deepEqual(entry.extensions, ['.em1', '.em2', '.eb2', '.emx', '.img', '.hfe', '.ez2']);
    assert.equal(entry.intakeSupported, true);
    assert.equal(entry.exportSupported, false);
    assert.match(entry.notes, /operating system/i);
    assert.match(entry.notes, /floppy-disk image/i);
    assert.match(entry.notes, /EZ2/i);
    assert.equal(findFormatEntry('.ez2')?.id, 'emax2_disk'); assert.equal(findFormatEntry('.emx')?.id, 'emax2_disk');
    assert.equal(findFormatEntry('.sfz')?.id, 'sfz');
    assert.equal(findFormatEntry('abdbank')?.id, 'abdbank');
  });

  it('detects the EMXP signature and self-checking bank header', () => {
    const bank = makeEmax2Bank();
    const detection = detectEmax2Bank(bank);
    assert.ok(detection, 'valid Emax II bank must be detected');
    assert.equal(detection.bankOffset, EMAX_SIGNATURE.length);
    assert.equal(detection.signatureOffset, 0);
    assert.equal(detection.variant, 'emax2');
    assert.equal(detection.pcmFormat, 'pcm16le');
    assert.equal(detection.sampleCount, 2); assert.equal(detection.sampleBytesUsed, 64);
    assert.equal(detection.presetCount, 1); assert.equal(detection.hasSamples, true);
    // 0x0C8 stores a CPU pointer (0x8000-based), normalized to a heap offset.
    assert.equal(detection.heapAllocOffset, 0x270);
    assert.equal(detection.trimmed, false);
    assert.match(describeEmax2Bank(detection), /Emax II.*2 sample\(s\)/);

    const raw = detectEmax2Bank(makeEmax2Bank({ signature: false }));
    assert.ok(raw, 'raw bank must be found by header scan alone');
    assert.equal(raw.signatureOffset, -1);
  });

  it('rejects an OS-only .EMX and distinguishes an empty but valid bank', () => {
    assert.equal(detectEmax2Bank(makeEmxOsOnly()), null, '.EMX OS image is not a bank');

    const empty = detectEmax2Bank(makeEmax2Bank({ withSamples: false }));
    assert.ok(empty, 'empty bank header is still structurally valid');
    assert.equal(empty.hasSamples, false); assert.equal(empty.sampleCount, 0);
    assert.equal(listEmax2Zones(empty).length, 0);
    assert.match(describeEmax2Bank(empty), /\[empty bank\]/);
    assert.throws(() => buildEmax2ImportBundle(makeEmax2Bank({ withSamples: false }), 'Empty.EM2'), /no samples/);
    assert.throws(() => buildEmax2ImportBundle(makeEmxOsOnly(), 'OS.EMX'), /no valid bank header/);
  });

  it('maps preset zones to SFZ regions and byte-exact WAV payloads', () => {
    const bank = makeEmax2Bank();
    const detection = detectEmax2Bank(bank);
    assert.ok(detection);
    const zones = listEmax2Zones(detection);
    assert.equal(zones.length, 2);
    assert.equal(zones[0].keyLow, 21); assert.equal(zones[0].keyHigh, 60); assert.equal(zones[0].rootKey, 81);
    assert.equal(zones[1].keyLow, 61); assert.equal(zones[1].keyHigh, 100); assert.equal(zones[1].rootKey, 69);
    assert.equal(zones[0].loopEnabled, true); assert.equal(zones[1].loopEnabled, false);

    const bundle = buildEmax2ImportBundle(bank, 'Elements.EM2');
    assert.equal(bundle.format, 'emax2_disk');
    assert.equal(bundle.audioFiles.length, 2);
    assert.match(bundle.sfzText, /lokey=21/); assert.match(bundle.sfzText, /hikey=60/);
    assert.match(bundle.sfzText, /pitch_keycenter=81/); assert.match(bundle.sfzText, /loop_mode=loop_continuous/);
    assert.ok(encodeSfzTextBuffer(bundle.sfzText).byteLength > 100);

    const firstWav = bundle.audioFiles[0].buffer;
    const decoded = decodeWav(firstWav);
    assert.equal(decoded.sampleRate, 44100);
    assert.equal(decoded.numSamples, 16);
    const expected = new Uint8Array(bank, EMAX_SIGNATURE.length + PARAM_BYTES, 32);
    assert.deepEqual(wavDataBytes(firstWav), expected, 'PCM16 frames must survive byte-identically');

    // The generated payload must feed the project's existing SFZ pipeline unchanged.
    // Extended regions keep the exact key/ranges; classic zones are a normalized
    // 0..127 projection by design, so assert the mapping on extendedRegions.
    const native = importSfzToNativeCapped(bundle.sfzText, bundle.sfzFileName, bundle.audioFiles);
    assert.equal(native.classicZones.length, 2);
    assert.equal(native.extendedRegions.length, 2);
    assert.equal(native.extendedRegions[0].lowKey, 21); assert.equal(native.extendedRegions[0].highKey, 60); assert.equal(native.extendedRegions[0].rootKey, 81);
    assert.equal(native.extendedRegions[1].lowKey, 61); assert.equal(native.extendedRegions[1].highKey, 100); assert.equal(native.extendedRegions[1].rootKey, 69);
    assert.ok(native.audioFiles.length >= 1);
  });

  it('documents the external fallback without executing it', () => {
    const cmd = buildEmax2ExternalConvertCommand('bank.em1', 'out');
    assert.deepEqual(cmd, ['-s', 'emax', '-d', 'sfz', '-f', 'bank.em1', 'out']);
  });
});
