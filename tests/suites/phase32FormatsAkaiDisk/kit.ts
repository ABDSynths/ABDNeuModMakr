// ── phase32FormatsAkaiDisk / kit — fixtures y helpers compartidos ──

export { createMockS1000Disk } from './fixtures/s1000.ts';
export { createMockS900Floppy, S900_BLOCK_SIZE } from './fixtures/s900.ts';

export function toArrayBuffer(buf: Uint8Array): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export { test } from './kitTest.ts';
