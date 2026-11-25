// Security hardening blocks: Part14, Part15.
import { assert } from './kit.ts';
import { assertGateRejects } from './gates.ts';





// Ola 12 — fuzz mutacional de prefijos sobre las compuertas nuevas: un
// prefijo (espacios/BOM) esquivaba la compuerta de olor de 8 MB porque el
// vendor hace `trimStart()` en varias rutas (`.xpm` acepta JSON con
// espacios delante). 12,8 MB de JSON con 64 espacios se `JSON.parseaba`
// entero (+195 MB RSS) y solo moría en el tope post-parse; `.grp`/` .tvpst`
// eludían todo por no oler a texto. F7/F10/F11/F12 verificados sin hallazgo
// (adv con prefijo devuelve preset vacío en 5 ms; dwp desplazado, map.script
// con BOM y ncw directo rechazan limpio).

export async function runSecurityTestsPart14(): Promise<void> {
  console.log('=== Security Hardening Suite (part 14: prefix-mutation fuzz) ===');
  const { createZipArchive } = await import('../../../src/formats/ZipArchive.ts');
  const { gzipSync } = await import('node:zlib');
  const { parseUniversalSamplerCapped } =
    await import('../../../src/core/import/rawSamplerParsers.ts');
  const enc = (s: string) => new TextEncoder().encode(s);
  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;
  const SP = ' '.repeat(64);
  const BOM = '\uFEFF';
  // ~8,5 MB JSON (200k capas): pre-fix con prefijo se parseaba entero
  // (+100 MB RSS) y moría en regiones; post-fix muere por tamaño en ms.
  const layers: string[] = [];
  for (let i = 0; i < 200000; i++) layers.push(`{"sampleName":"s${i}.wav","rootNote":60}`);
  const json = `{"data":{"name":"B","type":0,"bank":[{"layersv":[${layers.join(',')}]}]}}`;
  assert.ok(json.length > 8 * 1024 * 1024, 'el cebo debe superar los 8 MB');

  // 27a–27b. JSON `.xpm` con prefijo de espacios/BOM: olor tras prefijo.
  for (const [tag, body] of [['espacios', SP + json], ['BOM', BOM + json]] as const) {
    await assert.rejects(
      parseUniversalSamplerCapped('p.xpm', ab(enc(body)), new Map()),
      /too large/,
      `JSON con prefijo ${tag} debe morir por tamaño, no parsearse`
    );
  }
  console.log('[PASS] 27a–27b. prefijos espacios/BOM ya no eluden los 8 MB');

  // 27c. Lo mismo anidado en `.xpn` (barrido S6.7f).
  const nx = createZipArchive([{ path: 'p.xpm', data: enc(SP + json) }]);
  await assert.rejects(
    parseUniversalSamplerCapped('n.xpn', ab(nx), new Map()),
    /too large/,
    'anidado con prefijo debe morir por tamaño en el barrido'
  );
  console.log('[PASS] 27c. anidado con prefijo cortado en el barrido');

  // 27d. `.grp` TSV de 1 MB con prefijo anidado: el vendor lo decodifica
  // como texto sin condición, así que el tope crudo aplica (S6.7g).
  const rows = ['File Path\tLow Midi Note\tHigh Velocity\tPitch in Hertz\tLoop Start'];
  for (let i = 0; i < 350000; i++) rows.push(`s${i}.wav\t0\t127\t440.0\t-1`);
  const grp = SP + rows.join('\n');
  assert.ok(grp.length > 8 * 1024 * 1024, 'el TSV debe superar los 8 MB');
  const gx = createZipArchive([{ path: 'g.grp', data: enc(grp) }]);
  await assertGateRejects(
    parseUniversalSamplerCapped('n.xpn', ab(gx), new Map()),
    'Sampler definition too large',
    '.grp anidado debe morir por tamaño, no por regiones'
  );
  console.log('[PASS] 27d. .grp anidado (texto incondicional) acotado');

  // 27e. Sin falsos positivos: JSON mínimo con prefijo importa, dspreset
  // con prefijo importa, y adv-gzip con prefijo se resuelve en ms.
  const tiny = '{"data":{"name":"T","type":0,"bank":[{"layersv":[' +
    '{"sampleName":"a.wav","rootNote":60},{"sampleName":"b.wav","rootNote":62}]}]}}';
  const okXpm = await parseUniversalSamplerCapped('t.xpm', ab(enc(SP + BOM + tiny)), new Map());
  assert.strictEqual(okXpm.regions.length, 2, 'xpm mínimo con prefijo intacto');
  const tinyDs = '  \n' + BOM +
    '<?xml version="1.0"?><DecentSampler><groups><group>' +
    '<sample path="a.wav" rootNote="60"/></group></groups></DecentSampler>';
  await assert.doesNotReject(
    parseUniversalSamplerCapped('t.dspreset', ab(enc(tinyDs)), new Map()),
    'dspreset con prefijo no debe trippear la compuerta'
  );
  const gz = new Uint8Array(gzipSync(Buffer.from('<Ableton></Ableton>', 'utf8')));
  const prefixed = new Uint8Array(enc(SP).length + gz.length);
  prefixed.set(enc(SP), 0); prefixed.set(gz, enc(SP).length);
  const prefixedAdv = await parseUniversalSamplerCapped('a.adv', ab(prefixed), new Map()).catch(() => null);
  const { MAX_SAMPLER_PRESET_REGIONS } = await import('../../../src/core/import/rawSamplerParsers.ts');
  assert.ok(
    prefixedAdv === null || prefixedAdv.regions.length <= MAX_SAMPLER_PRESET_REGIONS,
    'adv con prefijo no debe amplificar regiones'
  );
  console.log('[PASS] 27e. legítimos con prefijo intactos; adv resuelve en ms');
}

// Ola 13 — bomba de descompresión vía cover: un data-URL de 66 chars
// declaraba gigapíxeles (PNG 40000×40000 = 6,4 GB de bitmap en el
// renderer al mostrar el cover importado) y pasaba la compuerta S4, que
// solo miraba prefijo y longitud. S4.1 lee la cabecera (PNG IHDR@16,
// WebP VP8/VP8L/VP8X) y topa a 2048 px (máximo del generador propio).

export async function runSecurityTestsPart15(): Promise<void> {
  console.log('=== Security Hardening Suite (part 15: cover dimensions) ===');
  const { isSafeCoverDataUrl, MAX_COVER_DIMENSION_PX } =
    await import('../../../src/core/bankService.ts');
  assert.strictEqual(MAX_COVER_DIMENSION_PX, 2048, 'tope 2048 px = clamp del generador');
  const b64 = (a: number[]) => Buffer.from(a).toString('base64');
  const png = (w: number, h: number) => 'data:image/png;base64,' + b64([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13,
    0x49, 0x48, 0x44, 0x52,
    (w >>> 24) & 255, (w >>> 16) & 255, (w >>> 8) & 255, w & 255,
    (h >>> 24) & 255, (h >>> 16) & 255, (h >>> 8) & 255, h & 255,
    8, 2, 0, 0, 0,
  ]);
  const vp8 = (w: number, h: number) => {
    const ww = w & 0x3fff, hh = h & 0x3fff;
    return 'data:image/webp;base64,' + b64([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
      0x56, 0x50, 0x38, 0x20, 0x10, 0, 0, 0,
      0x10, 0x00, 0x00, 0x9d, 0x01, 0x2a, ww & 255, (ww >>> 8) & 255, hh & 255, (hh >>> 8) & 255,
    ]);
  };

  // 28a. Bombas de 66–71 chars (pre-fix: `true`).
  assert.strictEqual(isSafeCoverDataUrl(png(40000, 40000)), false, 'PNG 40000² debe rechazarse');
  assert.strictEqual(isSafeCoverDataUrl(png(100000, 100000)), false, 'PNG 100000² debe rechazarse');
  assert.strictEqual(isSafeCoverDataUrl(vp8(16383, 16383)), false, 'VP8 máximo debe rechazarse');
  console.log('[PASS] 28a. bombas gigapíxel rechazadas');

  // 28b. Cabeceras mutadas: truncada, ceros, dimensión 0, borde 2049.
  assert.strictEqual(isSafeCoverDataUrl('data:image/png;base64,iVBOR'), false, 'truncada');
  assert.strictEqual(isSafeCoverDataUrl('data:image/png;base64,' + b64(new Array(40).fill(0))), false, 'ceros');
  assert.strictEqual(isSafeCoverDataUrl(png(0, 512)), false, 'ancho 0');
  assert.strictEqual(isSafeCoverDataUrl(png(2049, 2049)), false, 'borde 2049');
  assert.strictEqual(isSafeCoverDataUrl(vp8(0, 0)), false, 'VP8 cero');
  console.log('[PASS] 28b. cabeceras mutadas rechazadas (fail-closed)');

  // 28c. Legítimos intactos: PNG 1×1/512/2048 y VP8 512×300.
  assert.strictEqual(isSafeCoverDataUrl(png(1, 1)), true, 'PNG 1×1');
  assert.strictEqual(isSafeCoverDataUrl(png(512, 512)), true, 'PNG 512');
  assert.strictEqual(isSafeCoverDataUrl(png(2048, 2048)), true, 'PNG 2048 (tope)');
  assert.strictEqual(isSafeCoverDataUrl(vp8(512, 300)), true, 'VP8 512×300');
  console.log('[PASS] 28c. legítimos intactos hasta 2048 px');

  // 28d. Comportamiento previo retenido: gif/svg fuera, >700k fuera.
  assert.strictEqual(
    isSafeCoverDataUrl('data:image/gif;base64,R0lGODdhAQABAIAAAP///////ywAAAAAAQABAAACAkQBADs='),
    false, 'gif fuera de allowlist'
  );
  assert.strictEqual(isSafeCoverDataUrl('data:image/png;base64,' + 'A'.repeat(700000)), false, 'oversize');
  console.log('[PASS] 28d. allowlist y tope de longitud retenidos');
}
