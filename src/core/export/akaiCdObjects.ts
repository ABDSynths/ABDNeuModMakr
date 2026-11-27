// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S1000/S2000 CD: sample & program objects
// ─────────────────────────────────────────────────────────
// Cabecera de sample de 150 B (192 en S3000) + PCM16 LE, y programa de 150 B
// por keygroup con sus cuatro zonas de 24 B. Offsets de las notas MIT
// (DOCS/AKAI_CD_WRITER.md): 0x80 en +0x0F, loops en +0x26, pareja en +0x88,
// keygroup con next en +1, crossfade en +30, zonas desde +34 y cola 0xFFFF.

import { encodeAkaiText } from './akaiCdLayout.ts';
import type {
  AkaiCdEnvelope,
  AkaiCdKeygroupInput,
  AkaiCdProgramInput,
  AkaiCdSampleInput,
  AkaiCdTarget,
  AkaiCdZoneInput,
} from './akaiCdTypes.ts';

const S1000_HEADER = 150;
const S3000_HEADER = 192;

const DEFAULT_AMP: AkaiCdEnvelope = { attack: 0, decay: 50, sustain: 99, release: 30 };
const DEFAULT_FILTER_ENV: AkaiCdEnvelope = { attack: 0, decay: 50, sustain: 99, release: 30 };

export function akaiCdHeaderSize(target: AkaiCdTarget): number {
  return target === 's3000' ? S3000_HEADER : S1000_HEADER;
}

function clampByte(value: number, min = 0, max = 255): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function writeEnvelope(bytes: Uint8Array, offset: number, env: AkaiCdEnvelope): void {
  bytes[offset] = clampByte(env.attack, 0, 99);
  bytes[offset + 1] = clampByte(env.decay, 0, 99);
  bytes[offset + 2] = clampByte(env.sustain, 0, 99);
  bytes[offset + 3] = clampByte(env.release, 0, 99);
}

function writePcm16(bytes: Uint8Array, offset: number, pcm: Int16Array): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < pcm.length; i++) view.setInt16(offset + i * 2, pcm[i], true);
}

/** Sample completo: cabecera de 150/192 B y detrás el PCM16 little-endian. */
export function buildAkaiCdSampleBytes(sample: AkaiCdSampleInput, target: AkaiCdTarget): Uint8Array {
  const header = akaiCdHeaderSize(target);
  const bytes = new Uint8Array(header + sample.pcm16.length * 2);
  const view = new DataView(bytes.buffer);
  const rate = sample.sampleRate ?? 44100;
  const loop = sample.loop;

  bytes[0] = 3;
  bytes[1] = rate === 22050 ? 0 : 1;
  bytes[2] = clampByte(sample.rootNote ?? 60, 0, 127);
  bytes.set(encodeAkaiText(sample.name), 3);
  bytes[0x0f] = 0x80;
  bytes[0x10] = loop ? 1 : 0;
  // Índice 0-based del primer loop activo (el lector MIT recorre desde aquí).
  bytes[0x11] = 0;
  bytes[0x13] = clampByte(sample.loopMode ?? (loop ? 1 : 2), 0, 3);
  view.setInt16(0x14, sample.pitchOffset256 ?? 0, true);
  view.setUint32(0x1a, sample.pcm16.length, true);
  view.setUint32(0x1e, 0, true);
  view.setUint32(0x22, Math.max(0, sample.pcm16.length - 1), true);
  if (loop) {
    view.setUint32(0x26, loop.end, true);
    view.setUint16(0x2a, 0, true);
    view.setUint32(0x2c, loop.length, true);
    view.setUint16(0x30, 9999, true);
  }
  view.setUint16(0x88, sample.stereoPartner ?? 0xffff, true);
  view.setUint16(0x8a, rate, true);
  writePcm16(bytes, header, sample.pcm16);
  return bytes;
}

function writeZone(bytes: Uint8Array, offset: number, zone: AkaiCdZoneInput | undefined): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  bytes.set(encodeAkaiText(zone?.sample ?? ''), offset);
  bytes[offset + 12] = zone ? clampByte(zone.lowVelocity ?? 1, 1, 127) : 0;
  bytes[offset + 13] = zone ? clampByte(zone.highVelocity ?? 127, 1, 127) : 0;
  view.setInt8(offset + 14, clampByte(zone?.tuneCents ?? 0, -64, 63));
  view.setInt8(offset + 15, clampByte(zone?.tuneSemitones ?? 0, -64, 63));
  view.setInt8(offset + 16, clampByte(zone?.loudness ?? 0, -99, 99));
  view.setInt8(offset + 17, clampByte(zone?.filter ?? 0, -99, 99));
  view.setInt8(offset + 18, clampByte(zone?.pan ?? 0, -99, 99));
  bytes[offset + 19] = zone ? clampByte(zone.playback ?? 0, 0, 4) : 2;
  view.setUint16(offset + 20, clampByte(zone?.crossfade ?? 0, 0, 0xffff), true);
  view.setUint16(offset + 22, 0xffff, true);
}

function writeKeygroup(
  bytes: Uint8Array,
  offset: number,
  nextOffset: number,
  keygroup: AkaiCdKeygroupInput
): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  bytes[offset] = 2;
  view.setUint16(offset + 1, nextOffset, true);
  bytes[offset + 3] = clampByte(keygroup.lowKey ?? 24, 0, 127);
  bytes[offset + 4] = clampByte(keygroup.highKey ?? 127, 0, 127);
  view.setInt8(offset + 5, clampByte(keygroup.tuneCents ?? 0, -64, 63));
  view.setInt8(offset + 6, clampByte(keygroup.tuneSemitones ?? 0, -64, 63));
  bytes[offset + 7] = clampByte(keygroup.filter ?? 99, 0, 99);
  writeEnvelope(bytes, offset + 12, { ...DEFAULT_AMP, ...keygroup.ampEnvelope });
  writeEnvelope(bytes, offset + 20, { ...DEFAULT_FILTER_ENV, ...keygroup.filterEnvelope });
  bytes[offset + 30] = 0;
  bytes[offset + 31] = 4;
  for (let i = 0; i < 4; i++) writeZone(bytes, offset + 34 + i * 24, keygroup.zones[i]);
}

/** Programa: cabecera de 150/192 B y keygroups de 150/192 B encadenados. */
export function buildAkaiCdProgramBytes(program: AkaiCdProgramInput, target: AkaiCdTarget): Uint8Array {
  const header = akaiCdHeaderSize(target);
  const keygroups = program.keygroups.length;
  const bytes = new Uint8Array(header * (1 + keygroups));
  const view = new DataView(bytes.buffer);

  bytes[0] = 1;
  view.setUint16(1, header, true);
  bytes.set(encodeAkaiText(program.name), 3);
  bytes[0x0f] = clampByte(program.midiProgram ?? 0, 0, 127);
  bytes[0x11] = clampByte(program.polyphony ?? 32, 1, 127);
  bytes[0x13] = clampByte(program.lowKey ?? 24, 0, 127);
  bytes[0x14] = clampByte(program.highKey ?? 127, 0, 127);
  bytes[0x19] = clampByte(program.volume ?? 99, 0, 99);
  bytes[0x27] = clampByte(program.bendToPitch ?? 2, 0, 12);
  bytes[0x2a] = keygroups;
  for (let i = 0; i < keygroups; i++) {
    const next = i + 1 < keygroups ? header * (i + 2) : 0;
    writeKeygroup(bytes, header * (i + 1), next, program.keygroups[i]);
  }
  return bytes;
}
