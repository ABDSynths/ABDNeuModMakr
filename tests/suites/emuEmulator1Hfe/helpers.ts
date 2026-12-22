import { crc16Ibm } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/index.ts';

export function encodeFmBits(payload: Uint8Array, trackNo: number): Uint8Array {
  const bits: number[] = [];
  const pushByte = (v: number): void => {
    for (let k = 0; k < 8; k++) bits.push((v >> k) & 1);
  };
  for (let i = 0; i < 8; i++) pushByte(0x00);
  pushByte(0xfa); pushByte(0x96);
  const addrCrc = crc16Ibm(new Uint8Array([trackNo]));
  pushByte(trackNo); pushByte(addrCrc & 0xff); pushByte((addrCrc >> 8) & 0xff);
  for (let i = 0; i < 8; i++) pushByte(0xff);
  for (let i = 0; i < 4; i++) pushByte(0x00);
  pushByte(0xfa); pushByte(0x96);
  for (let i = 0; i < payload.length; i++) pushByte(payload[i]);
  const dataCrc = crc16Ibm(payload);
  pushByte(dataCrc & 0xff); pushByte((dataCrc >> 8) & 0xff);
  for (let i = 0; i < 8; i++) pushByte(0x00);

  const cells: number[] = [];
  for (const b of bits) {
    cells.push(0, 1, 0, b ? 1 : 0);
  }
  const half = 15625;
  const out = new Uint8Array(half);
  for (let i = 0; i < Math.min(cells.length, half * 8); i++) {
    if (cells[i]) out[i >> 3] |= 1 << (i & 7);
  }
  return out;
}

export function buildSyntheticEmulator1Hfe(): Uint8Array {
  const tracks = Array.from({ length: 35 }, () => new Uint8Array(3584));
  const writeU16 = (buf: Uint8Array, off: number, v: number): void => {
    buf[off] = v & 0xff; buf[off + 1] = (v >> 8) & 0xff;
  };
  const bA = new Uint8Array(16 * 3584);
  bA[0] = 0x14; bA[0x10] = 2; bA[0x20] = 12;
  writeU16(bA, 0x12, 0x20c0); writeU16(bA, 0x14, 0x2100);
  writeU16(bA, 0x18, 0x2180); writeU16(bA, 0x1a, 0x0080); writeU16(bA, 0x1c, 0x2200); writeU16(bA, 0x1e, 0x0100);
  writeU16(bA, 0x22, 0x20c0); writeU16(bA, 0x24, 0x2300);
  writeU16(bA, 0x28, 0x2340); writeU16(bA, 0x2a, 0x00c0); writeU16(bA, 0x2c, 0x2400); writeU16(bA, 0x2e, 0x0000);
  for (let k = 0; k < 25; k++) {
    const timer = Math.round(0x400 - 416 * Math.pow(2, (12 - k) / 12));
    const vcf = Math.min(5, Math.round(((24 - k) * 5) / 24));
    writeU16(bA, 0xc0 + k * 2, (timer & 0x03ff) | (vcf << 13) | (1 << 11));
  }
  for (let i = 0x100; i < 0x400; i++) bA[i] = (i & 1) ? 0x55 : 0xd5;
  for (let t = 0; t < 16; t++) tracks[2 + t].set(bA.subarray(t * 3584, (t + 1) * 3584));

  const bB = new Uint8Array(16 * 3584);
  bB[0] = 0x04;
  writeU16(bB, 4, 0x2010); writeU16(bB, 8, 0x2100); writeU16(bB, 10, 0x0001); writeU16(bB, 12, 0x2102); writeU16(bB, 14, 0x0100);
  for (let i = 0x10; i < 0x202; i++) bB[i] = 0x48;
  for (let t = 0; t < 16; t++) tracks[18 + t].set(bB.subarray(t * 3584, (t + 1) * 3584));

  const trackStride = Math.ceil(31250 / 512) * 512;
  const img = new Uint8Array(1024 + 35 * trackStride);
  img.set(Buffer.from('HXCPICFE'), 0);
  img[8] = 0; img[9] = 35; img[10] = 1; img[11] = 3;
  writeU16(img, 12, 312); img[16] = 0x0b; writeU16(img, 18, 1);
  for (let t = 0; t < 35; t++) {
    const offBytes = 1024 + t * trackStride;
    writeU16(img, 512 + t * 4, offBytes / 512);
    writeU16(img, 512 + t * 4 + 2, 31250);
    const s0 = encodeFmBits(tracks[t], t);
    for (let pos = 0, s = 0; s < s0.length; pos += 512, s += 256) {
      img.set(s0.subarray(s, Math.min(s + 256, s0.length)), offBytes + pos);
    }
  }
  return img;
}