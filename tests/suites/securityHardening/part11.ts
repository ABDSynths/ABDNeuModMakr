// Security hardening blocks: Part20.
import { assert } from './kit.ts';
import { assertGateRejects } from './gates.ts';





// Ola 18 — mentira de `uncompressedSize` vs inflado real: el `inflateRaw`
// del vendor crece por duplicación sin cota en el bucle (el único freno es
// el tamaño DECLARADO). Un ZIP de 146 KB que declara 1 KB pero infla 150 MB
// pasaba todos los topes S6.1 por cabecera y se extraía entero (medido
// pre-fix: 150 MB sin throw, en el barrido y en la expansión de triage).
// S6.7l infla por streaming nativo con tope real de salida + tope de total
// real, y migra a async las rutas de expansión (triage/timeCapsule/batch/
// neuron) que tocaban el extractor sin cota.

export async function runSecurityTestsPart20(): Promise<void> {
  console.log('=== Security Hardening Suite (part 20: liar-size inflate) ===');
  const { parseZipArchiveCapped } = await import('../../../src/formats/ZipArchive.ts');
  const { listZipSamplerProgramsCapped } =
    await import('../../../src/core/import/rawSamplerParsers.ts');
  const enc = (s: string) => new TextEncoder().encode(s);
  const ab = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

  // Builder mínimo con tamaños declarados arbitrarios (el vendor no lo
  // ofrece: `createZipArchive` siempre declara lo real).
  function liarZip(entries: Array<{ name: string; declared: number; payload: Uint8Array }>): Uint8Array {
    const chunks: Uint8Array[] = [];
    const centrals: Uint8Array[] = [];
    let offset = 0;
    for (const e of entries) {
      const name = enc(e.name);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true); lh.setUint16(8, 8, true);
      lh.setUint32(18, e.payload.byteLength, true);
      lh.setUint32(22, e.declared, true);
      lh.setUint16(26, name.length, true);
      chunks.push(new Uint8Array(lh.buffer), name, e.payload);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true);
      cd.setUint16(10, 8, true);
      cd.setUint32(20, e.payload.byteLength, true);
      cd.setUint32(24, e.declared, true);
      cd.setUint16(28, name.length, true);
      cd.setUint32(42, offset, true);
      centrals.push(new Uint8Array(cd.buffer), name);
      offset += 30 + name.length + e.payload.byteLength;
    }
    const cdStart = offset;
    let cdSize = 0;
    for (const c of centrals) { chunks.push(c); cdSize += c.byteLength; }
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(8, entries.length, true);
    eocd.setUint16(10, entries.length, true);
    eocd.setUint32(12, cdSize, true);
    eocd.setUint32(16, cdStart, true);
    chunks.push(new Uint8Array(eocd.buffer));
    const total = chunks.reduce((n, c) => n + c.byteLength, 0);
    const out = new Uint8Array(total);
    let p = 0;
    for (const c of chunks) { out.set(c, p); p += c.byteLength; }
    return out;
  }

  // Generación de un solo `deflateRawSync` nativo (sin troceado con `drain`:
  // el churn de promesas del troceado hambreaba el loop y falseaba los
  // presupuestos de tiempo de las partes concurrentes).
  const { deflateRawSync } = await import('node:zlib');

  // 33a. Mentiroso ~110 KB → 110 MB: la expansión acotada muere por salida
  // real, no por cabecera; memoria plana y rechazo rápido.
  const big = new Uint8Array(deflateRawSync(Buffer.alloc(110 * 1024 * 1024, 0x41), { level: 1 }));
  assert.ok(big.byteLength < 1024 * 1024, 'el cebo debe caber en un email');
  const liar = liarZip([{ name: 'prog.xpm', declared: 1024, payload: big }]);
  await assertGateRejects(
    parseZipArchiveCapped(liar),
    'ZIP entry inflates too large',
    'mentiroso 1 KB→150 MB debe morir por inflado real'
  );
  await assert.rejects(
    listZipSamplerProgramsCapped('liar.zip', ab(liar)),
    /inflates too large/,
    'el barrido tampoco debe inflar la mentira'
  );
  console.log('[PASS] 33a. liar-size ~110 KB→110 MB cortado por salida real');

  // 33b. Total REAL (no declarado): 4 entradas de 80 MB reales (1 KB
  // declarados) superan los 300 MB al barrer. Mismo payload reutilizado.
  const eighty = new Uint8Array(deflateRawSync(Buffer.alloc(80 * 1024 * 1024, 0x42), { level: 1 }));
  const distributed = liarZip(
    [0, 1, 2, 3].map((i) => ({ name: `p${i}.xpm`, declared: 1024, payload: eighty }))
  );
  await assertGateRejects(
    listZipSamplerProgramsCapped('dist.zip', ab(distributed)),
    'Sampler definition too large',
    '360 MB reales acumulados deben morir por tope total real'
  );
  console.log('[PASS] 33b. total real acumulado acotado (320 MB en ~300 KB)');

  // 33c. Sin falsos positivos: STORE + DEFLATE honestos con bytes exactos,
  // y el listado de bank sobre el extractor acotado sigue funcionando.
  const { createZipArchive } = await import('../../../src/formats/ZipArchive.ts');
  const { listNeuronBankModels } = await import('../../../src/core/import/neuronBankImporter.ts');
  const payload = enc('MNAME-DATA');
  const okZip = createZipArchive([
    { path: 'Models/000.model/MName', data: payload },
    { path: 'Models/000.model/map.script', data: enc(';map V1\n[/* I0 M0 L0 H127 */]\n') },
  ]);
  const back = await parseZipArchiveCapped(okZip);
  assert.equal(back.length, 2, 'ZIP honesto intacto');
  const mname = back.find((e) => e.path.endsWith('MName'));
  assert.ok(mname && Buffer.from(mname.data).equals(Buffer.from(payload)), 'bytes exactos tras inflado acotado');
  const models = await listNeuronBankModels('b.zip', ab(okZip));
  assert.ok(Array.isArray(models), 'listado de bank intacto sobre extracción acotada');
  console.log('[PASS] 33c. ZIP honesto byte-exacto; bank intacto');
}
