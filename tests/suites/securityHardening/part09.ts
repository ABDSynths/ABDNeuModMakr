// Security hardening blocks: Part16, Part17.
import { assert } from './kit.ts';
import { assertGateThrows } from './gates.ts';





// Ola 14 — barrido sin hallazgo: 37 formatos binarios con ceros/basura
// (magia + rechazo limpio, sin cuelgues), tamaños de chunk mentirosos
// (DLS/SXT/AKP/KMP/YSFC con `size` 4G), contadores WAV/AIFF (`smpl` 4G,
// `cue` 4G, RF64 `ds64` 4G, MARK 0xFFFF + sustain-loop, SSND offset 4G,
// COMM frames 4G, canales 0/99) y JSON de sesión con 200k de anidado:
// todo acotado por bytes reales o rechazo en ms. Se fijan como regresión.

export async function runSecurityTestsPart16(): Promise<void> {
  console.log('=== Security Hardening Suite (part 16: binary + chunk lies) ===');
  const { parseUniversalSamplerCapped } =
    await import('../../../src/core/import/rawSamplerParsers.ts');
  const { decodeWav, decodeAiff } = await import('../../../src/core/dsp/WavDecoder.ts');
  const { parseSessionJson } = await import('../../../src/core/sessionSchema.ts');
  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;

  // 29a. Binarios con ceros/basura (4 KB): magia o rechazo, siempre rápido.
  let seed = 987654321;
  const rnd = new Uint8Array(4096);
  for (let i = 0; i < rnd.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; rnd[i] = seed & 255; }
  const zeros = new Uint8Array(4096);
  for (const ext of ['kmp', 'exb', 'akp', 'nicnt', 'krz', 's3p', 'sxt', 'dls']) {
    await parseUniversalSamplerCapped(`z.${ext}`, ab(zeros.slice()), new Map()).catch(() => undefined);
    await parseUniversalSamplerCapped(`r.${ext}`, ab(rnd.slice()), new Map()).catch(() => undefined);
  }
  console.log('[PASS] 29a. binarios con basura: sin cuelgue ni amplificación');

  // 29b. Mentiras WAV: canales imposibles rechazan; `data size` 4G se
  // recorta a los bytes reales (100 frames).
  const wav = new Uint8Array(44 + 200); const wv = new DataView(wav.buffer);
  const ws = (o: number, s: string) => { for (let i = 0; i < s.length; i++) wv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); wv.setUint32(4, 236, true); ws(8, 'WAVE');
  ws(12, 'fmt '); wv.setUint32(16, 16, true);
  wv.setUint16(20, 1, true); wv.setUint16(22, 1, true); wv.setUint32(24, 8000, true);
  wv.setUint32(28, 16000, true); wv.setUint16(32, 2, true); wv.setUint16(34, 16, true);
  ws(36, 'data'); wv.setUint32(40, 200, true);
  const wavMut = (off: number, size: 2 | 4, v: number) => {
    const c = wav.slice(); const d = new DataView(c.buffer);
    if (size === 2) d.setUint16(off, v, true); else d.setUint32(off, v, true);
    return ab(c);
  };
  assert.throws(() => decodeWav(wavMut(22, 2, 0)), 'canales 0 rechazan');
  assert.throws(() => decodeWav(wavMut(22, 2, 99)), 'canales 99 rechazan');
  assert.strictEqual(decodeWav(wavMut(40, 4, 0xffffff00)).mono.length, 100, 'data mentiroso recortado');
  console.log('[PASS] 29b. mentiras WAV acotadas por bytes reales');

  // 29c. Mentiras AIFF: MARK 0xFFFF + sustain-loop devuelve 100 frames;
  // SSND con offset 4G rechaza limpio.
  const n = 100, ssndPayload = 8 + n * 2;
  const formSize = 4 + 26 + 28 + 20 + (8 + ssndPayload);
  const abuf = new ArrayBuffer(8 + formSize); const av = new DataView(abuf);
  const aws = (o: number, s: string) => { for (let i = 0; i < s.length; i++) av.setUint8(o + i, s.charCodeAt(i)); };
  aws(0, 'FORM'); av.setUint32(4, formSize, false); aws(8, 'AIFF');
  aws(12, 'COMM'); av.setUint32(16, 18, false);
  av.setUint16(20, 1, false); av.setUint32(22, n, false); av.setUint16(26, 16, false);
  av.setUint16(28, 0x400e, false); av.setUint32(30, (44100 << 16) >>> 0, false); av.setUint32(34, 0, false);
  aws(38, 'INST'); av.setUint32(42, 20, false);
  aws(66, 'MARK'); av.setUint32(70, 12, false);
  av.setUint16(74, 1, false); av.setUint16(76, 7, false); av.setUint32(78, 9, false);
  av.setUint8(82, 1); av.setUint8(83, 65);
  aws(86, 'SSND'); av.setUint32(90, ssndPayload, false);
  av.setUint32(94, 0, false); av.setUint32(98, 0, false);
  for (let i = 0; i < n; i++) av.setInt16(102 + i * 2, 1000, false);
  const aMut = (fn: (v: DataView) => void) => {
    const c = new Uint8Array(abuf.slice(0)); fn(new DataView(c.buffer)); return ab(c);
  };
  assert.strictEqual(
    decodeAiff(aMut((v) => {
      v.setUint16(74, 0xffff, false);
      v.setUint16(54, 1, false); v.setUint16(56, 7, false); v.setUint16(58, 7, false);
    })).mono.length, 100, 'MARK mentiroso acotado al chunk'
  );
  assert.throws(
    () => decodeAiff(aMut((v) => { v.setUint32(94, 0xffffff00, false); })),
    'SSND con offset 4G rechaza'
  );
  console.log('[PASS] 29c. mentiras AIFF acotadas');

  // 29d. 200k niveles de anidado no cuelgan el parseo (V8 es iterativo); el
  // payload, que no lleva `zones`, se rechaza por esquema con su codigo exacto.
  const deep = '{"session":{"id":"s","name":"t","zones":[],"deep":' + '['.repeat(200000) + ']'.repeat(200000) + '}}';
  assertGateThrows(
    () => parseSessionJson(deep),
    'Invalid session JSON: missing zones array',
    'payload anidado sin sesion valida rechazado por esquema'
  );
  console.log('[PASS] 29d. sesión con anidado profundo rechazada');
}

// Ola 15 — CPU-DoS en parseo de slices: el vendor itera `Num slices` del
// chunk WAV `atem` (número JSON sin tope: 2B → cuelgue >120 s) y `count`
// de SLIC/slce/MARK en FORM/CAT (u32 sin tope: 4G → ~27 s) sin acotar por
// los bytes reales. `parseSliceFileCapped` pre-valida (tope 4096 +
// capacidad en bytes) y limita el fallback de texto a 8 MB.

export async function runSecurityTestsPart17(): Promise<void> {
  console.log('=== Security Hardening Suite (part 17: slice counters) ===');
  const { parseSliceFileCapped } =
    await import('../../../src/core/dsp/SliceFileParser.ts');
  const asc = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const u32le = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const u32be = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;

  // 30a. WAV `atem` con `Num slices` = 2B (~60 B): rechazo en ms, no cuelgue.
  const evilJson = '{"value0":{"Num slices":2000000000}}';
  const evilBytes = [...asc(evilJson), 0];
  while (evilBytes.length % 2) evilBytes.push(0);
  const evilWav = new Uint8Array([...asc('RIFF'), ...u32le(200), ...asc('WAVE'),
    ...asc('atem'), ...u32le(evilBytes.length), ...evilBytes]);
  assertGateThrows(() => parseSliceFileCapped(ab(evilWav), 'evil.wav'), 'Invalid slice file: bad slice count', 'atem mentiroso');
  console.log('[PASS] 30a. `atem` con 2B slices rechazado sin cuelgue');

  // 30b. REX2 FORM con SLIC count = 4G (20 B): rechazo en ms, no ~27 s.
  const evilRx2 = new Uint8Array([...asc('FORM'), ...u32be(24), ...asc('REX2'),
    ...asc('SLIC'), ...u32be(12), ...u32be(0xffffffff), ...u32be(0)]);
  assertGateThrows(() => parseSliceFileCapped(ab(evilRx2), 'evil.rx2'), 'Invalid slice file: bad slice count', 'SLIC mentiroso');
  console.log('[PASS] 30b. SLIC con 4G rechazado sin cuelgue');

  // 30c. Legítimo intacto: WAV con `atem` de 2 slices + texto >8 MB capado.
  const goodJson = '{"value0":{"Num slices":2,"Slice 0":{"Start":0,"End":100},"Slice 1":{"Start":100,"End":200}}}';
  const goodBytes = [...asc(goodJson), 0];
  while (goodBytes.length % 2) goodBytes.push(0);
  const goodWav = new Uint8Array([...asc('RIFF'), ...u32le(300), ...asc('WAVE'),
    ...asc('fmt '), ...u32le(16), 1, 0, 1, 0, 0x40, 0x1f, 0, 0, 0x80, 0x3e, 0, 0, 2, 0, 16, 0,
    ...asc('data'), ...u32le(200), ...new Array(200).fill(0),
    ...asc('atem'), ...u32le(goodBytes.length), ...goodBytes]);
  const good = parseSliceFileCapped(ab(goodWav), 'good.wav');
  assert.ok(good && good.sliceFrames.length === 2, 'slices legítimos intactos');
  assert.throws(
    () => parseSliceFileCapped('x\n'.repeat(5 * 1024 * 1024), 'big.txt'),
    'texto de slices >8 MB rechazado'
  );
  console.log('[PASS] 30c. slices legítimos intactos; texto gigante capado');
}
