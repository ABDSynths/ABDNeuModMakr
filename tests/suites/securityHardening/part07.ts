// Security hardening blocks: Part12, Part13.
import { assert } from './kit.ts';
import { assertGateRejects } from './gates.ts';





// ── Parte 12 (red-team 2026-11-06, ola 10): map.script gigante + .dwp monstruo. ──
// `parseMapScript` troceaba sin tope (30 MB basura → 503 ms + 225 MB RSS;
// 1 GB tumbaría la pestaña) y `.dwp` apilaba zonas sin pre-conteo binario.
// `decodeNcw` es inalcanzable (solo lo importa un test) y `parseDwpChunks`
// está acotado por el buffer: verificados sin amplificación.

export async function runSecurityTestsPart12(): Promise<void> {
  console.log('=== Security Hardening Suite (part 12: map.script cap + dwp zones) ===');
  const { APP_MAX_MAP_SCRIPT_TEXT_BYTES, assertMapScriptBufferSafe, parseMapScriptCapped } =
    await import('../../../src/formats/ModelFormat.ts');
  const { parseUniversalSamplerCapped } = await import('../../../src/core/import/rawSamplerParsers.ts');

  // 25a. map.script de 2 MB: muere por bytes y por texto, sin trocear nada.
  const bigText = 'x'.repeat(2 * 1024 * 1024);
  assert.throws(
    () => parseMapScriptCapped(bigText, 'evil-model'),
    /map\.script too large/,
    'texto gigante debe rechazarse antes del split'
  );
  assert.throws(
    () => assertMapScriptBufferSafe(new Uint8Array(2 * 1024 * 1024), 'evil-model'),
    /map\.script too large/,
    'buffer gigante debe rechazarse antes de decodificar'
  );
  assert.ok(APP_MAX_MAP_SCRIPT_TEXT_BYTES === 1024 * 1024, 'tope 1 MB (40x del canónico)');
  console.log('[PASS] 25a. map.script gigante cortado por bytes y por texto');

  // 25b. map.script canónico intacto (formato 1027 líneas, cuenta zonas).
  const canon = [
    'MapVersionMajor 0', 'MapVersionMinor 9', 'MapVersionBuild 2',
    '000LowKey 48', '000HiKey 52', '000RootKey 50', '000LowSource 1', '000HiSource 2',
    '001LowKey 53', '001HiKey 60', '001RootKey 57', '001LowSource 3',
  ].join('\n');
  const ms = parseMapScriptCapped(canon, 'ok-model');
  assert.strictEqual(ms.activeZones.length, 2, 'dos zonas activas');
  assert.strictEqual(ms.activeZones[0].sampleLow, '000001.scape', 'mapea al .scape');
  console.log('[PASS] 25b. map.script canónico intacto');

  // 25c. `.dwp` con 100k contenedores (2,8 MB) muere en el tope post-parse;
  // uno legítimo de 1 zona pasa. (parseDwpChunks ya es O(n) acotado.)
  const le32 = (v: number) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff];
  const mkContainer = () => {
    const sub = [...le32(0x0004), ...le32(5), ...le32(0), ...[0x73, 0x2e, 0x77, 0x61, 0x76]];
    return [...le32(0x0003), ...le32(sub.length), ...le32(0), ...sub];
  };
  const head = [...[0x44, 0x77, 0x50, 0x72], ...new Array(0x5a - 4).fill(0),
    ...le32(0x0066), ...le32(4), ...le32(0), ...[0x54, 0x65, 0x73, 0x74]];
  const evilParts = [...head];
  for (let i = 0; i < 100000; i++) evilParts.push(...mkContainer());
  await assertGateRejects(
    parseUniversalSamplerCapped('evil.dwp', new Uint8Array(evilParts).buffer as ArrayBuffer, new Map()),
    'Sampler preset declares too many regions',
    '100k zonas .dwp deben morir en el tope post-parse'
  );
  const okDwp = new Uint8Array([...head, ...mkContainer(), ...le32(0x0002), ...le32(0), ...le32(0)]);
  const ok = await parseUniversalSamplerCapped('ok.dwp', okDwp.buffer as ArrayBuffer, new Map());
  assert.strictEqual(ok.regions.length, 1, '.dwp de 1 zona intacto');
  console.log('[PASS] 25c. .dwp monstruo cortado; legítimo intacto');
}

// Ola 11 — ZIP-anidado: el vendor indexaba y extraía CADA entrada del
// `.zip`/`.xpn` sin topes propios, y las compuertas S6.7–S6.7d solo miraban
// el fichero exterior. Un `.dspreset` con 190k etiquetas sin cerrar metido
// en un `.xpn` de 4 MB esquivaba el pre-conteo y colgaba el hilo > 100 s
// (cuadrático medido: 2k→93 ms, 8k→1,5 s, 20k→7,2 s); un `.xpm` gzip
// anidado se inflaba sin tope. `assertZipContentsSafe` replica las
// compuertas planas por entrada + recurre en zips anidados (tope prof. 3).

export async function runSecurityTestsPart13(): Promise<void> {
  console.log('=== Security Hardening Suite (part 13: nested-zip sweep) ===');
  const { createZipArchive } = await import('../../../src/formats/ZipArchive.ts');
  const { gzipSync } = await import('node:zlib');
  const { MAX_SAMPLER_PRESET_REGIONS, listZipSamplerProgramsCapped, parseUniversalSamplerCapped } =
    await import('../../../src/core/import/rawSamplerParsers.ts');
  const enc = (s: string) => new TextEncoder().encode(s);
  const ab = (u: Uint8Array) => u.buffer as ArrayBuffer;

  // 26a. dspreset anidado con 190k etiquetas sin cerrar (4 MB en `.xpn`):
  // pre-fix colgaba > 100 s; ahora muere en el pre-conteo por entrada.
  const cpuXml = `<DecentSampler><ui/><groups><group>${'<sample rootNote="60"'.repeat(190000)}</group></groups></DecentSampler>`;
  const cpuXpn = createZipArchive([{ path: 'cpu.dspreset', data: enc(cpuXml) }]);
  await assertGateRejects(
    parseUniversalSamplerCapped('nested.xpn', ab(cpuXpn), new Map()),
    'Sampler preset declares too many region tags',
    'dspreset anidado debe morir en el pre-conteo, no colgar el hilo', `(cpu.dspreset: >${MAX_SAMPLER_PRESET_REGIONS} \`<sample\` occurrences, pre-parse)`
  );
  await assertGateRejects(
    listZipSamplerProgramsCapped('nested.xpn', ab(cpuXpn)),
    'Sampler preset declares too many region tags',
    'el listado también debe barrer antes de extraer', `(cpu.dspreset: >${MAX_SAMPLER_PRESET_REGIONS} \`<sample\` occurrences, pre-parse)`
  );
  console.log('[PASS] 26a. dspreset anidado cortado sin colgar');

  // 26b. `.xpm` gzip válido anidado (30k capas): el inflado anidado ya no
  // es libre — o cabe y muere en el tope post-parse, sin amplificación.
  const layers: string[] = [];
  for (let i = 0; i < 30000; i++) layers.push(`{"sampleName":"s${i}.wav","rootNote":60}`);
  const mpcJson = `{"data":{"name":"B","type":0,"bank":[{"layersv":[${layers.join(',')}]}]}}`;
  const nestedGz = new Uint8Array(gzipSync(Buffer.from(mpcJson, 'utf8')));
  const xpmXpn = createZipArchive([{ path: 'prog.xpm', data: nestedGz }]);
  await assertGateRejects(
    parseUniversalSamplerCapped('nested2.xpn', ab(xpmXpn), new Map()),
    'Sampler preset declares too many regions',
    '30k capas anidadas deben morir en el tope post-parse'
  );
  console.log('[PASS] 26b. xpm gzip anidado acotado');

  // 26c. Legítimo anidado intacto: dspreset mínimo en `.xpn` parsea y lista.
  const tinyDs = '<?xml version="1.0"?><DecentSampler><groups><group>' +
    '<sample path="a.wav" rootNote="60"/></group></groups></DecentSampler>';
  const okXpn = createZipArchive([{ path: 'ok.dspreset', data: enc(tinyDs) }]);
  await assert.doesNotReject(
    parseUniversalSamplerCapped('ok.xpn', ab(okXpn), new Map()),
    'dspreset mínimo anidado no debe trippear el barrido'
  );
  const listed = await listZipSamplerProgramsCapped('ok.xpn', ab(okXpn));
  assert.ok(Array.isArray(listed), 'el listado anidado sigue funcionando');
  console.log('[PASS] 26c. legítimo anidado intacto');
}
