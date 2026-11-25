// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Manifest Merge & RIFF `atem` Chunk I/O
// ─────────────────────────────────────────────────────────

import type { MidiAutoSampleManifest } from '@abdsynths/shared/contracts/recordingSession';

export function appendResumedRecordingToManifest(
  existingPcm: Float32Array,
  existingManifest: MidiAutoSampleManifest,
  appendedPcm: Float32Array,
  updatedEvents: Array<{
    eventIndex: number;
    localNoteOnFrame: number;
    localNoteOffFrame: number;
    localTailEndFrame: number;
    peakDbfs?: number;
    status?: 'recorded' | 'failed';
  }>
): { mergedPcm: Float32Array; updatedManifest: MidiAutoSampleManifest } {
  const baseFrame = existingPcm.length;
  const mergedPcm = new Float32Array(existingPcm.length + appendedPcm.length);
  mergedPcm.set(existingPcm, 0);
  mergedPcm.set(appendedPcm, baseFrame);

  const nextEvents = existingManifest.events.map((ev) => ({ ...ev }));
  for (const u of updatedEvents) {
    const target = nextEvents[u.eventIndex];
    if (!target) continue;
    target.status = u.status ?? 'recorded';
    target.noteOnFrame = baseFrame + u.localNoteOnFrame;
    target.noteOffFrame = baseFrame + u.localNoteOffFrame;
    target.tailEndFrame = baseFrame + u.localTailEndFrame;
    if (u.peakDbfs !== undefined) target.peakDbfs = u.peakDbfs;
  }

  return {
    mergedPcm,
    updatedManifest: {
      ...existingManifest,
      events: nextEvents,
    },
  };
}

const ATEM_MAGIC = 'atem';

export function embedManifestInWavBytes(
  wavBytes: Uint8Array | ArrayBuffer,
  manifest: MidiAutoSampleManifest
): Uint8Array {
  const src = wavBytes instanceof Uint8Array ? wavBytes : new Uint8Array(wavBytes);
  if (src.byteLength < 44) return src;
  let baseLen = src.byteLength;
  const srcView = new DataView(src.buffer, src.byteOffset, src.byteLength);
  if (srcView.getUint32(0, false) === 0x52494646) {
    let pos = 12;
    while (pos + 8 <= src.byteLength) {
      const id = String.fromCharCode(src[pos], src[pos + 1], src[pos + 2], src[pos + 3]);
      const sz = srcView.getUint32(pos + 4, true);
      if (id === ATEM_MAGIC) {
        baseLen = pos;
        break;
      }
      pos += 8 + sz + (sz % 2);
    }
  }

  const jsonBytes = new TextEncoder().encode(
    JSON.stringify({
      abdAutoSampleManifest: manifest,
      Num_slices: manifest.events.length,
    })
  );
  const pad = jsonBytes.byteLength % 2 === 1 ? 1 : 0;
  const chunkTotal = 8 + jsonBytes.byteLength + pad;
  const out = new Uint8Array(baseLen + chunkTotal);
  out.set(src.subarray(0, baseLen), 0);

  const offset = baseLen;
  for (let i = 0; i < 4; i++) out[offset + i] = ATEM_MAGIC.charCodeAt(i);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  view.setUint32(offset + 4, jsonBytes.byteLength, true);
  out.set(jsonBytes, offset + 8);
  view.setUint32(4, out.byteLength - 8, true);
  return out;
}

export function extractManifestFromWavBytes(
  wavBytes: Uint8Array | ArrayBuffer
): MidiAutoSampleManifest | null {
  const bytes = wavBytes instanceof Uint8Array ? wavBytes : new Uint8Array(wavBytes);
  if (bytes.byteLength < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, false) !== 0x52494646) return null;

  let pos = 12;
  while (pos + 8 <= bytes.byteLength) {
    const id = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const size = view.getUint32(pos + 4, true);
    const dataStart = pos + 8;
    if (id === ATEM_MAGIC && dataStart + size <= bytes.byteLength) {
      try {
        const text = new TextDecoder().decode(bytes.subarray(dataStart, dataStart + size));
        const parsed = JSON.parse(text.replace(/\0+$/, ''));
        if (parsed?.abdAutoSampleManifest?.events) {
          return parsed.abdAutoSampleManifest as MidiAutoSampleManifest;
        }
      } catch {
        return null;
      }
    }
    pos = dataStart + size + (size % 2);
  }
  return null;
}
