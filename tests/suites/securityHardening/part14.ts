// Security hardening blocks: Part23.
import { assert } from './kit.ts';
import { assertGateRejects } from './gates.ts';





// Ola 21 — presupuesto acumulado de expansión: `parseZipArchiveCapped` topa
// cada archivo (300 MB), pero `expandNestedZipBuffer` no sumaba entre
// anidados: 4 `.zip` honestos de 160 MB (cada entrada ≤100 MB, cada anidado
// ≤300 MB) expandían 640 MB residentes desde 640 KB sin que nada fallara
// (medido pre-fix: 118 MB → 1009 MB RSS). S6.7o cuenta lo EMITIDO y falla
// ANTES de copiar al superar el tope total; el agotamiento aborta todo
// (error propio, no se traga como zip corrupto).

export async function runSecurityTestsPart23(): Promise<void> {
  console.log('=== Security Hardening Suite (part 23: cumulative expansion budget) ===');
  const { createZipArchive } = await import('../../../src/formats/ZipArchive.ts');
  const { expandNestedZipBuffer } = await import('../../../src/app/import/triageOps.ts');
  const enc = (s: string) => new TextEncoder().encode(s);

  function rawZip(entries: Array<{ name: string; declared: number; payload: Uint8Array }>): Uint8Array {
    const chunks: Uint8Array[] = []; const centrals: Uint8Array[] = []; let off = 0;
    for (const e of entries) {
      const nm = enc(e.name);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(8, 8, true);
      lh.setUint32(18, e.payload.byteLength, true); lh.setUint32(22, e.declared, true); lh.setUint16(26, nm.length, true);
      chunks.push(new Uint8Array(lh.buffer), nm, e.payload);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(10, 8, true);
      cd.setUint32(20, e.payload.byteLength, true); cd.setUint32(24, e.declared, true); cd.setUint16(28, nm.length, true);
      cd.setUint32(42, off, true);
      centrals.push(new Uint8Array(cd.buffer), nm);
      off += 30 + nm.length + e.payload.byteLength;
    }
    const cdSize = centrals.reduce((n, c) => n + c.byteLength, 0);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, entries.length, true); eocd.setUint16(10, entries.length, true);
    eocd.setUint32(12, cdSize, true); eocd.setUint32(16, off, true);
    const parts = [...chunks, ...centrals, new Uint8Array(eocd.buffer)];
    const total = parts.reduce((n, c) => n + c.byteLength, 0);
    const out = new Uint8Array(total); let p = 0;
    for (const c of parts) { out.set(c, p); p += c.byteLength; }
    return out;
  }
  // 36a. Distribuida honesta (31×10 MB en ~330 KB): muere por acumulado.
  // Un solo payload reutilizado y generación de un solo `deflateRawSync`
  // (las partes con presupuestos de tiempo corren en concurrencia: el
  // troceado por streaming con `drain` quema el loop mucho más).
  const { deflateRawSync } = await import('node:zlib');
  const ten = new Uint8Array(deflateRawSync(Buffer.alloc(10 * 1024 * 1024, 0x42)));
  const nested = rawZip([{ name: 'a.bin', declared: 10 * 1024 * 1024, payload: ten }]);
  const trap = createZipArchive(Array.from({ length: 31 }, (_, i) => ({ path: `n${i}.zip`, data: nested })));
  assert.ok(trap.byteLength < 1024 * 1024, 'el cebo distribuido cabe en un email');
  const outTrap: { name: string; buffer: ArrayBuffer }[] = [];
  await assertGateRejects(
    expandNestedZipBuffer(trap, '', outTrap, 0),
    'ZIP expansion too large',
    '310 MB distribuidos deben morir por presupuesto acumulado'
  );
  console.log('[PASS] 36a. bomba distribuida 310 MB cortada por acumulado');

  // 36b. Legítimo intacto: anidados pequeños se expanden enteros.
  const inner1 = createZipArchive([{ path: 'a.txt', data: enc('hello-a') }]);
  const inner2 = createZipArchive([{ path: 'b.txt', data: enc('hello-b') }]);
  const okOuter = createZipArchive([
    { path: 'top.txt', data: enc('hello-top') },
    { path: 'n1.zip', data: inner1 },
    { path: 'n2.zip', data: inner2 },
  ]);
  const outOk: { name: string; buffer: ArrayBuffer }[] = [];
  await expandNestedZipBuffer(okOuter, 'pack', outOk, 0);
  assert.equal(outOk.length, 3, 'los 3 ficheros honestos se expanden');
  assert.ok(outOk.some((f) => f.name === 'pack/n1/a.txt'), 'contenido anidado con prefijo');
  console.log('[PASS] 36b. anidados honestos intactos');

  // 36c. Zip anidado corrupto (EOCD + central válidos, stream inválido: la
  // extracción TIRA) → se conserva crudo (fallback intacto; el error de
  // presupuesto, en cambio, aborta todo y no se traga).
  const badCentral = (() => {
    const nm = enc('x.bin');
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(8, 8, true);
    lh.setUint32(18, 10, true); lh.setUint32(22, 10, true); lh.setUint16(26, nm.length, true);
    const body = new Uint8Array(10); // ceros: stream deflate inválido
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(10, 8, true);
    cd.setUint32(20, 10, true); cd.setUint32(24, 10, true); cd.setUint16(28, nm.length, true);
    cd.setUint32(42, 0, true);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, 1, true); eocd.setUint16(10, 1, true);
    eocd.setUint32(12, 46 + nm.length, true); eocd.setUint32(16, 30 + nm.length + 10, true);
    const parts = [new Uint8Array(lh.buffer), nm, body, new Uint8Array(cd.buffer), nm, new Uint8Array(eocd.buffer)];
    const total = parts.reduce((n, c) => n + c.byteLength, 0);
    const out = new Uint8Array(total); let p = 0;
    for (const c of parts) { out.set(c, p); p += c.byteLength; }
    return out;
  })();
  const corruptOuter = createZipArchive([
    { path: 'MName', data: enc('CORRUPT') },
    { path: 'bad.zip', data: badCentral },
  ]);
  const outCorrupt: { name: string; buffer: ArrayBuffer }[] = [];
  await expandNestedZipBuffer(corruptOuter, '', outCorrupt, 0);
  assert.ok(outCorrupt.some((f) => f.name === 'bad.zip'), 'zip corrupto se conserva crudo');
  console.log('[PASS] 36c. fallback de zip corrupto intacto');
}
