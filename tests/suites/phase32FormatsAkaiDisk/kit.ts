// ── phase32FormatsAkaiDisk / kit — fixtures y helpers compartidos ──

export { createMockS1000Disk } from './fixtures/s1000.ts';
export { createMockS900Floppy } from './fixtures/s900.ts';

export function toArrayBuffer(buf: Uint8Array): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export async function test(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err instanceof Error ? err.message : String(err)}`);
    throw err;
  }
}
