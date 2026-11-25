// Security hardening blocks: Part22.
import { assert } from './kit.ts';





// Ola 20 — gigapíxel por declaración en portadas: la ola 13 topó los
// data-URL de portada en carga de bank/render (`MAX_COVER_DIMENSION_PX`), pero
// quedaron tres adopciones sin compuerta de dimensiones: el verbatim de
// `convertImageToCoverWebp` (adoptaba el webp tal cual con width 16383 en
// metadatos), la cápsula (`isWebpBytes` = solo magia) y `validateWebpDataUrl`
// (solo longitud/prefijo). Un VP8X de 30 bytes declarando 16383×16383 se
// adoptaba en las tres (medido pre-fix) → ~1 GB de bitmap al mostrarlo, y el
// `createImageBitmap` del camino con canvas lo decodificaba entero ANTES de
// normalizar a `targetSize`. S6.7n lee dimensiones declaradas sin decodificar
// (WebP/PNG-IHDR/JPEG-SOF/SVG) y topa: importación ≤2048, decode ≤8192 con
// reescalado al decodificar cuando se conoce y excede `targetSize`.

export async function runSecurityTestsPart22(): Promise<void> {
  console.log('=== Security Hardening Suite (part 22: cover declared-dimensions) ===');
  const { createHeadlessWebpBytes, convertImageToCoverWebp, webpBytesToDataUrl } =
    await import('../../../src/core/coverArtwork.ts');
  const { extractTimeCapsuleFromFiles } = await import('../../../src/core/timeCapsule.ts');
  const { validateWebpDataUrl } = await import('../../../src/core/sessionSchema.ts');
  const { createZipArchive } = await import('../../../src/formats/ZipArchive.ts');
  const enc = (s: string) => new TextEncoder().encode(s);

  // VP8X mínimo (30 bytes) que declara 16383×16383.
  function gigapixelWebp(): Uint8Array {
    const out = new Uint8Array(30);
    out.set([0x52, 0x49, 0x46, 0x46], 0);
    new DataView(out.buffer).setUint32(4, 22, true);
    out.set([0x57, 0x45, 0x42, 0x50], 8);
    out.set([0x56, 0x50, 0x38, 0x58], 12);
    new DataView(out.buffer).setUint32(16, 10, true);
    out[20] = 0x10;
    const w = 16383 - 1, h = 16383 - 1;
    out[24] = w & 0xff; out[25] = (w >> 8) & 0xff; out[26] = (w >> 16) & 0xff;
    out[27] = h & 0xff; out[28] = (h >> 8) & 0xff; out[29] = (h >> 16) & 0xff;
    return out;
  }
  const giga = gigapixelWebp();

  // 35a. Triple adopción cerrada: conversión, cápsula y validador de sesión.
  await assert.rejects(
    convertImageToCoverWebp(giga, { originalName: 'cover.webp' }),
    /out of bounds/,
    'verbatim no debe adoptar 16383×16383'
  );
  const trapZip = createZipArchive([
    { path: 'MName', data: enc('GIGACOVER') },
    { path: 'map.script', data: enc(';map V1\n[/* I0 M0 L0 H127 */]\n') },
    { path: '05_extended_model/cover.webp', data: giga },
  ]);
  const cap = await extractTimeCapsuleFromFiles([{ name: 'evil.nmpack', data: trapZip }]);
  assert.equal(cap.coverWebpBytes, null, 'la cápsula no debe adoptar el gigapíxel');
  assert.throws(
    () => validateWebpDataUrl('processConfig.coverArtwork.webpDataUrl', webpBytesToDataUrl(giga)),
    /out of bounds/,
    'la sesión no debe persistir el gigapíxel'
  );
  console.log('[PASS] 35a. gigapíxel declarado rechazado en conversión, cápsula y sesión');

  // 35b. PNG con IHDR mentiroso (10000×10000, 70 bytes) muere pre-decode.
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x27, 0x10, 0x00, 0x00, 0x27, 0x10,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  await assert.rejects(
    convertImageToCoverWebp(png, { originalName: 'evil.png' }),
    /out of bounds/,
    'PNG 10000×10000 debe morir antes de decodificar'
  );
  console.log('[PASS] 35b. PNG con IHDR mentiroso rechazado pre-decode');

  // 35c. Sin falsos positivos: webp 512 de la app intacto en las tres vías.
  const ok = createHeadlessWebpBytes(512, 512);
  const convOk = await convertImageToCoverWebp(ok, { originalName: 'ok.webp' });
  assert.equal(convOk.artwork.width, 512, 'verbatim honesto intacto');
  const okZip = createZipArchive([
    { path: 'MName', data: enc('NESTEDOK') },
    { path: 'map.script', data: enc(';map V1\n[/* I0 M0 L0 H127 */]\n') },
    { path: '05_extended_model/cover.webp', data: ok },
  ]);
  const capOk = await extractTimeCapsuleFromFiles([{ name: 'ok.nmpack', data: okZip }]);
  assert.ok(capOk.coverWebpBytes && capOk.coverWebpBytes.length > 0, 'cápsula adopta cover honesto');
  assert.doesNotThrow(
    () => validateWebpDataUrl('processConfig.coverArtwork.webpDataUrl', webpBytesToDataUrl(ok)),
    'el validador acepta cover honesto'
  );
  console.log('[PASS] 35c. cover honesto intacto en conversión, cápsula y sesión');
}
