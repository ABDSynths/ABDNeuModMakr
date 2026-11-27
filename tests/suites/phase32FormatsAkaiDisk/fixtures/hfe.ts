// ── phase32FormatsAkaiDisk / fixtures / hfe — minimal HFE rev0 writer ──
//
// Builds just enough of the HxC/Gotek container for the reader: header, track
// LUT in 512-byte blocks and the 256-byte side-interleaved MFM cell stream.
// Callers pass the raw cell bytes per (track, side) so fixtures can be as
// small as one track instead of a full 1.6 MB S950 medium.

export const HFE_SECTOR_SIZE = 1024;

function pushBits(out: number[], value: number, count: number): void {
  for (let bit = count - 1; bit >= 0; bit--) out.push((value >> bit) & 1);
}

function pushSync(out: number[]): void {
  pushBits(out, 0x4489, 16);
  pushBits(out, 0x4489, 16);
  pushBits(out, 0x4489, 16);
}

/** One MFM byte: a zero clock cell before every data bit. */
function pushEncoded(out: number[], byte: number): void {
  for (let bit = 7; bit >= 0; bit--) {
    out.push(0);
    out.push((byte >> bit) & 1);
  }
}

export function crc16(bytes: number[]): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= (byte & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc;
}

/** Encodes one 1024-byte sector (ID + data address marks, both CRCs). */
export function encodeHfeSector(
  cyl: number,
  head: number,
  sec: number,
  data: Uint8Array
): Uint8Array {
  const bits: number[] = [];
  for (let i = 0; i < 32; i++) bits.push(0);
  pushSync(bits);
  pushEncoded(bits, 0xfe);
  const id = [cyl, head, sec, 3]; // size code 3 => 1024 bytes
  for (const byte of id) pushEncoded(bits, byte);
  const idCrc = crc16([0xa1, 0xa1, 0xa1, 0xfe, ...id]);
  pushEncoded(bits, idCrc >> 8);
  pushEncoded(bits, idCrc & 0xff);

  for (let i = 0; i < 32; i++) bits.push(0);
  pushSync(bits);
  pushEncoded(bits, 0xfb);
  for (const byte of data) pushEncoded(bits, byte);
  const dataCrc = crc16([0xa1, 0xa1, 0xa1, 0xfb, ...data]);
  pushEncoded(bits, dataCrc >> 8);
  pushEncoded(bits, dataCrc & 0xff);

  while (bits.length % 8 !== 0) bits.push(0);
  const cells = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bits.length; i++) cells[i >> 3] |= bits[i] << (i & 7);
  return cells;
}

export function concatCells(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let write = 0;
  for (const part of parts) {
    out.set(part, write);
    write += part.length;
  }
  return out;
}

function padTo(value: Uint8Array, multiple: number): Uint8Array {
  const length = Math.ceil(value.length / multiple) * multiple;
  if (length === value.length) return value;
  const out = new Uint8Array(length);
  out.set(value);
  return out;
}

export interface HfeBuildOptions {
  tracks: number;
  sides: number;
  /** MFM cells indexed track * sides + side; missing entries stay empty. */
  cells?: Uint8Array[];
  /** Header byte 8; defaults to 0 (rev 0). */
  revision?: number;
  /** Header byte 11; defaults to 0 (ISO/IBM MFM). */
  encoding?: number;
}

export function buildHfe(options: HfeBuildOptions): Uint8Array {
  const { tracks, sides, cells = [] } = options;
  const lutOffset = 512;
  const dataOffset = 1024;
  const trackBlobs: Array<{ offset: number; length: number }> = [];
  const blobs: Uint8Array[] = [];
  let cursor = dataOffset;

  for (let track = 0; track < tracks; track++) {
    const sidesHere = Array.from({ length: sides }, (_, side) =>
      padTo(cells[track * sides + side] ?? new Uint8Array(0), 256)
    );
    const half = Math.max(...sidesHere.map((side) => side.length));
    if (half === 0) {
      trackBlobs.push({ offset: 0, length: 0 });
      continue;
    }

    const width = sides === 1 ? half : half * 2;
    const blob = new Uint8Array(width);
    for (let pos = 0; pos < half; pos += 256) {
      for (let side = 0; side < sides; side++) {
        const chunk = sidesHere[side].subarray(pos, pos + 256);
        blob.set(chunk, pos * (sides === 1 ? 1 : 2) + side * 256);
      }
    }

    const aligned = padTo(blob, 512);
    trackBlobs.push({ offset: cursor / 512, length: aligned.length });
    blobs.push(aligned);
    cursor += aligned.length;
  }

  const out = new Uint8Array(cursor);
  out.set(new TextEncoder().encode('HXCPICFE'), 0);
  out[8] = options.revision ?? 0;
  out[9] = tracks;
  out[10] = sides;
  out[11] = options.encoding ?? 0;
  const view = new DataView(out.buffer);
  view.setUint16(18, lutOffset / 512, true);
  for (let track = 0; track < tracks; track++) {
    view.setUint16(lutOffset + track * 4, trackBlobs[track].offset, true);
    view.setUint16(lutOffset + track * 4 + 2, trackBlobs[track].length, true);
  }
  let write = dataOffset;
  for (const blob of blobs) {
    out.set(blob, write);
    write += blob.length;
  }
  return out;
}
