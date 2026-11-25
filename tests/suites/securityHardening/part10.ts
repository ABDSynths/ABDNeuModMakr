// Security hardening blocks: Part18, Part19.
import { assert, createZipArchive } from './kit.ts';
import { assertGateThrows } from './gates.ts';





export async function runSecurityTestsPart18() {
  console.log('=== Security Hardening Suite (part 18: slice text amplification) ===');
  const { parseSliceFileCapped } =
    await import('../../../src/core/dsp/SliceFileParser.ts');
  const asc = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const u32le = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;

  // 31a. 8 MB de líneas cortas (`0\n`×4M): antes 4 M markers (~600 MB heap).
  assertGateThrows(
    () => parseSliceFileCapped('0\n'.repeat(4 * 1024 * 1024), 'evil.txt'),
    'Invalid slice file: too many lines',
    'amplificación por líneas'
  );
  console.log('[PASS] 31a. texto 8 MB / 4 M líneas rechazado sin amplificar');

  // 31b. RIFF >8 MB sin slices (TABs en el audio): antes decode+split entero.
  const big = new Uint8Array(9 * 1024 * 1024);
  big.set(asc('RIFF')); big.set(asc('WAVE'), 8);
  big.set(asc('data'), 12);
  for (let i = 100; i < big.length; i += 997) big[i] = 9; // TABs dispersos
  for (let i = 200; i < big.length; i += 4999) big[i] = 10; // \n dispersos
  assert.strictEqual(parseSliceFileCapped(ab(big), 'big.wav'), null);
  console.log('[PASS] 31b. RIFF 9 MB sin slices → null sin decodificar');

  // 31c. Chunk `cue ` truncado: antes RangeError sin capturar; ahora null.
  const trunc = new Uint8Array([...asc('RIFF'), ...u32le(12), ...asc('WAVE'), ...asc('cue '), ...u32le(4)]);
  assert.strictEqual(parseSliceFileCapped(ab(trunc), 'trunc.wav'), null);
  // Labels legítimos por buffer intactos.
  const labels = new TextEncoder().encode('0.0\t1.0\tA\n1.0\t2.0\tB\n');
  const lab = parseSliceFileCapped(ab(labels), 'marks.txt');
  assert.ok(lab && lab.sliceFrames.length === 2, 'labels legítimos intactos');
  console.log('[PASS] 31c. chunk truncado → null; labels legítimos intactos');

  // 31d. Bypass por prefijo (espacios + RIFF + atem bomba): sin cuelgue + cue 4G.
  const atemJson = '{"value0":{"Num slices":2000000000}}';
  const pre = new TextEncoder().encode(`  RIFF....WAVEatem \t${atemJson}\t`);
  assert.strictEqual(parseSliceFileCapped(ab(pre), 'evil.wav'), null);
  const cue4g = new Uint8Array([...asc('RIFF'), ...u32le(56), ...asc('WAVE'),
    ...asc('cue '), ...u32le(0xffffffff)]);
  assert.strictEqual(parseSliceFileCapped(ab(cue4g), 'c.wav'), null);
  console.log('[PASS] 31d. prefijo + cue 4G: sin cuelgue, sin hallazgo');
}

// Ola 17 — bypass del barrido ZIP-anidado por extensión de contenedor: el
// vendor recurre en `listZipSamplerPrograms` a
// `zip|xpn|iso|img|dsk|bin|hda|out|efe|ede|gkh|e4b|esi`, pero el barrido S6.7f
// solo entraba en `.zip`/`.xpn`. Un `outer.zip` → `inner.bin` (ZIP
// renombrado) → `bomb.xpm.gz` eludía TODAS las compuertas: 23 KB listaban
// 500k layers (24→145 MB heap, medido pre-fix). S6.7k despacha por
// contenido y replica la lista de extensiones del vendor.

export async function runSecurityTestsPart19(): Promise<void> {
  console.log('=== Security Hardening Suite (part 19: nested-container bypass) ===');
  const { gzipSync } = await import('node:zlib');
  const { listZipSamplerProgramsCapped, parseUniversalSamplerCapped } =
    await import('../../../src/core/import/rawSamplerParsers.ts');
  const enc = (s: string) => new TextEncoder().encode(s);
  const ab = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

  // 32a. Bomba MPC3-JSON (>8 MB inflados) en ZIP con extensión `.bin`:
  // pre-fix listaba 500k layers; post-fix muere en el inflado acotado.
  const layers: string[] = [];
  for (let i = 0; i < 200000; i++) layers.push(`{"sampleName":"s${i}.wav","rootNote":60}`);
  const bigJson = `{"data":{"name":"B","type":0,"bank":[{"layersv":[${layers.join(',')}]}]}}`;
  assert.ok(bigJson.length > 8 * 1024 * 1024, 'el cebo debe superar los 8 MB');
  const bigGz = new Uint8Array(gzipSync(Buffer.from(bigJson, 'utf8')));
  const innerBin = createZipArchive([{ path: 'bomb.xpm', data: bigGz }]);
  const outer = createZipArchive([
    { path: 'inner.bin', data: innerBin },
    { path: 'readme.txt', data: enc('hello') },
  ]);
  await assert.rejects(
    listZipSamplerProgramsCapped('outer.zip', ab(outer)),
    /inflates too large/,
    'bomba en .bin anidado debe morir en el inflado acotado, no listarse'
  );
  await assert.rejects(
    parseUniversalSamplerCapped('outer.zip', ab(outer), new Map()),
    /inflates too large/,
    'la ruta de parse también debe barrer el .bin anidado'
  );
  console.log('[PASS] 32a. bomba xpm en contenedor .bin cortada por contenido');

  // 32b. Profundidad: cadena de 5 contenedores anidados (el vendor no
  // tiene tope) muere en `nested too deep`; 2 saltos legítimos listan.
  const tinyJson = '{"data":{"name":"T","type":0,"bank":[{"layersv":[' +
    '{"sampleName":"a.wav","rootNote":60},{"sampleName":"b.wav","rootNote":62}]}]}}';
  const tinyGz = new Uint8Array(gzipSync(Buffer.from(tinyJson, 'utf8')));
  let deep: Uint8Array = createZipArchive([{ path: 't.xpm', data: tinyGz }]);
  for (let i = 0; i < 5; i++) deep = createZipArchive([{ path: `l${i}.bin`, data: deep }]);
  await assert.rejects(
    listZipSamplerProgramsCapped('deep.zip', ab(deep)),
    /nested too deep/,
    '5 saltos de contenedor deben morir por profundidad'
  );
  let two: Uint8Array = createZipArchive([{ path: 't.xpm', data: tinyGz }]);
  for (let i = 0; i < 2; i++) two = createZipArchive([{ path: `l${i}.bin`, data: two }]);
  const twoListed = await listZipSamplerProgramsCapped('two.zip', ab(two));
  assert.ok(twoListed.some((p) => p.regionCount === 2), '2 saltos legítimos listan el xpm');
  console.log('[PASS] 32b. profundidad anidada acotada; 2 saltos intactos');

  // 32c. Sin falsos positivos: `.bin` basura o ISO corrupta resuelven
  // (el vendor los ignora), y el xpm mínimo en `.bin` lista con regiones.
  const garbage = await listZipSamplerProgramsCapped(
    'g.zip',
    ab(createZipArchive([{ path: 'x.bin', data: enc('nonsense'.repeat(100)) }]))
  );
  assert.ok(Array.isArray(garbage), '.bin ilegible no debe tirar el listado');
  const fakeIso = new Uint8Array(0x9000);
  fakeIso.set(enc('CD001'), 0x8001); // Magia ISO con directorios basura.
  const isoListed = await listZipSamplerProgramsCapped('f.iso', ab(fakeIso));
  assert.ok(Array.isArray(isoListed), 'ISO corrupta debe resolverse, no colgar');
  const okOuter = createZipArchive([{ path: 'inner.bin', data: createZipArchive([{ path: 't.xpm', data: tinyGz }]) }]);
  const okListed = await listZipSamplerProgramsCapped('ok.zip', ab(okOuter));
  assert.ok(okListed.some((p) => p.regionCount === 2), 'xpm mínimo en .bin lista sus 2 regiones');
  console.log('[PASS] 32c. contenedores opacos/legítimos intactos');
}
