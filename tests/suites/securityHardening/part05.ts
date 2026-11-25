// Security hardening blocks: Part7, Part8, Part9.
import { assert, buildDsSamples, buildNkiZones, buildPresetBomb, buildSfzQuadro } from './kit.ts';
import { assertGateRejects, assertGateThrows } from './gates.ts';

export async function runSecurityTestsPart7(): Promise<void> {
  console.log('=== Security Hardening Suite (part 7: SFZ quadratic) ===');
  const { importSfzToNativeCapped, MAX_SFZ_OPCODES_PER_BLOCK } = await import(
    '../../../src/formats/SfzParser.ts'
  );

  // 20a. Bomba cuadrática real: 232 KB que pre-fix costaban 1,7 GB / 26 s.
  const bomb = buildSfzQuadro(20000, 2048);
  assert.ok(bomb.length < 256 * 1024, 'la bomba debe caber en 256 KB');
  // Igual que 22d: el pre-conteo debe abortar en MAX+1, no recorrer los 20000.
  const proto = RegExp.prototype as { exec: (this: RegExp, s: string) => RegExpExecArray | null };
  const nativeExec = proto.exec;
  let scans = 0;
  proto.exec = function (this: RegExp, s: string) {
    const hit = nativeExec.call(this, s);
    if (this.source.includes('a-zA-Z0-9_')) scans++;
    return hit;
  };
  try {
    assertGateThrows(
      () => importSfzToNativeCapped(bomb, 'evil.sfz', []),
      'SFZ: header block with',
      'SFZ cuadrático debe rechazarse por bloque antes de fusionar'
    );
  } finally {
    proto.exec = nativeExec;
  }
  assert.ok(
    scans >= MAX_SFZ_OPCODES_PER_BLOCK + 1 && scans <= MAX_SFZ_OPCODES_PER_BLOCK + 2,
    `el pre-conteo SFZ debe abortar en MAX+1 (${MAX_SFZ_OPCODES_PER_BLOCK + 1}) de 20000 opcodes, no recorrerlos (fue ${scans})`
  );
  assert.equal(MAX_SFZ_OPCODES_PER_BLOCK, 128, 'tope documentado 128 opcodes/bloque');
  console.log('[PASS] 20a. bomba SFZ cuadrática (232 KB → 1,7 GB) rechazada antes del merge');

  // 20b. SFZ legítimo con global+group+regiones importa igual que antes.
  const legit =
    '<global>volume=0\n<group>lokey=36 hikey=72\n' +
    '<region>sample=piano_c4.wav key=60\n<region>sample=piano_g4.wav lokey=61 hikey=72 pitch_keycenter=67\n';
  const res = importSfzToNativeCapped(legit, 'piano.sfz', []);
  assert.equal(res.extendedRegions.length, 2, 'SFZ legítimo: 2 regiones');
  console.log('[PASS] 20b. SFZ legítimo intacto por el mismo camino');

  // 20c. `sample=` con ruta hostil no escapa: el parser solo usa basename.
  const trav = importSfzToNativeCapped(
    '<region>sample=../../../../etc/evil.wav key=60\n',
    't.sfz',
    []
  );
  const name0 = (trav.extendedRegions[0] as unknown as { sampleName?: string }).sampleName ?? '';
  assert.ok(!name0.includes('..') && !name0.includes('/'), `basename a salvo: ${name0}`);
  console.log('[PASS] 20c. sample= con traversal queda en basename (sin escape)');
}

export async function runSecurityTestsPart8(): Promise<void> {
  console.log('=== Security Hardening Suite (part 8: preset monsters) ===');
  const {
    parseUniversalSamplerCapped,
    MAX_SAMPLER_DEFINITION_TEXT_BYTES,
    MAX_SAMPLER_PRESET_REGIONS,
  } = await import('../../../src/core/import/rawSamplerParsers.ts');

  // 21a. `.dspreset` de ~9 MB (> 8 MB): rechazo pre-parse, sin DOM.
  const huge = buildDsSamples(150000);
  assert.ok(huge.byteLength > 8 * 1024 * 1024, 'el monstruo debe superar 8 MB');
  await assertGateRejects(
    parseUniversalSamplerCapped('evil.dspreset', huge.buffer as ArrayBuffer, new Map()),
    'Sampler definition too large',
    'definición gigante debe rechazarse antes de parsear'
  );
  assert.equal(MAX_SAMPLER_DEFINITION_TEXT_BYTES, 8 * 1024 * 1024, 'tope 8 MB');
  console.log('[PASS] 21a. dspreset de 9 MB rechazado pre-parse');

  // 21b. 20k zonas bajo el tope de tamaño: rechazo por conteo post-parse.
  const many = buildNkiZones(20000);
  assert.ok(many.byteLength < 8 * 1024 * 1024, 'debe entrar bajo el tope de tamaño');
  await assert.rejects(
    parseUniversalSamplerCapped('evil.nki', many.buffer as ArrayBuffer, new Map()),
    /too many region/,
    '20k regiones deben rechazarse aunque el fichero sea "pequeño" (pre-conteo o post-parse)'
  );
  assert.equal(MAX_SAMPLER_PRESET_REGIONS, 16384, 'tope 16384 regiones');
  console.log('[PASS] 21b. nki con 20k zonas rechazado por conteo');

  // 21c. Legítimos mínimos (dspreset + nki) parsean igual que antes.
  const okDs = await parseUniversalSamplerCapped(
    'p.dspreset',
    new TextEncoder().encode(
      '<?xml version="1.0"?><DecentSampler><groups><group><sample path="a.wav" rootNote="60" loNote="0" hiNote="127"/></group></groups></DecentSampler>'
    ).buffer as ArrayBuffer,
    new Map()
  );
  const okNki = await parseUniversalSamplerCapped(
    'p.nki',
    new TextEncoder().encode(
      '<?xml version="1.0"?><kontakt-instrument name="p"><zone sample="a.wav" rootKey="60" lowKey="0" highKey="127"/></kontakt-instrument>'
    ).buffer as ArrayBuffer,
    new Map()
  );
  assert.equal(okDs.regions.length, 1, 'dspreset legítimo: 1 región');
  assert.equal(okNki.regions.length, 1, 'nki legítimo: 1 región');
  console.log('[PASS] 21c. presets legítimos intactos por el mismo camino');
}

// ── Parte 9 (red-team 2026-11-06, ola 7): CPU-DoS bajo las compuertas. ──
// El tope post-parse de la ola 6 llegaba tarde: 7,3 MB con 190k `<sample>`
// sin cerrar quemaban 4,3 s de hilo principal (2,2 s la variante `.nki`)
// antes del rechazo. El coste es ~lineal en coincidencias, así que la
// compuerta pre-cuenta etiquetas con `indexOf` antes del parse del vendor.

export async function runSecurityTestsPart9(): Promise<void> {
  console.log('=== Security Hardening Suite (part 9: CPU-DoS under the gates) ===');
  const { parseUniversalSamplerCapped, MAX_SAMPLER_PRESET_REGIONS } = await import(
    '../../../src/core/import/rawSamplerParsers.ts'
  );
  const enc = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
  const bomb = (open: (i: number) => string, root: [string, string], n: number) =>
    enc(buildPresetBomb(open, root[0], root[1], n));
  const tagDetail = (file: string) => `(${file}: >${MAX_SAMPLER_PRESET_REGIONS} \`<sample\` occurrences, pre-parse)`;

  // 22a. Bomba dspreset (7,3 MB, el peor caso medido de la ola 7): rechazo
  // pre-parse rápido, sin quemar segundos de hilo principal.
  const dsBomb = bomb(
    (i) => `<sample path="s${i}.wav" rootNote="60">`,
    ['<DecentSampler><groups><group>', '</group></groups></DecentSampler>'],
    190000
  );
  assert.ok(dsBomb.byteLength > 7 * 1024 * 1024, 'la bomba debe rozar el tope de 8 MB');
  await assertGateRejects(
    parseUniversalSamplerCapped('r.dspreset', dsBomb, new Map()),
    'Sampler preset declares too many region tags',
    '190k tags deben rechazarse antes del parse caro', tagDetail('r.dspreset')
  );
  console.log('[PASS] 22a. bomba dspreset 7,3 MB rechazada en el pre-conteo');

  // 22b. Variante nki: mismo rechazo pre-parse, afirmado por el codigo de
  // error (fichero, tope y etiqueta) y por el stack sin frames del vendor
  // (el parser no llego a invocarse). El coste temporal de este caso vive en
  // `security_perf_opt_in.test.ts` (ABD_SECURITY_PERF=1), nunca aqui.
  const nkiBomb = bomb(
    (i) => `<zone sample="s${i}.wav" rootKey="60">`,
    ['<kontakt-instrument name="r">', '</kontakt-instrument>'],
    190000
  );
  await assertGateRejects(
    parseUniversalSamplerCapped('r.nki', nkiBomb, new Map()),
    'Sampler preset declares too many region tags',
    '190k zonas deben rechazarse antes del parse caro',
    `(r.nki: >${MAX_SAMPLER_PRESET_REGIONS} \`<zone\` occurrences, pre-parse)`
  );
  console.log('[PASS] 22b. bomba nki 7,1 MB rechazada en el pre-conteo');

  // 22c. El pre-conteo imita `\b` del vendor en ambas direcciones:
  // `<samples>` (envoltorio) NO cuenta, `<sample-x>` (el vendor lo casa) SÍ.
  let manyWrappers = '<?xml version="1.0"?><DecentSampler><groups><group>';
  for (let i = 0; i < 20000; i++) manyWrappers += '<samples></samples>';
  manyWrappers += '<sample path="a.wav" rootNote="60"/></group></groups></DecentSampler>';
  await assert.doesNotReject(
    parseUniversalSamplerCapped('w.dspreset', enc(manyWrappers), new Map()),
    '20k envoltorios `<samples>` no deben trippear el pre-conteo'
  );
  let dashTags = '<?xml version="1.0"?><DecentSampler><groups><group>';
  for (let i = 0; i < 17000; i++) dashTags += `<sample-x path="s${i}.wav"/>`;
  dashTags += '</group></groups></DecentSampler>';
  await assertGateRejects(
    parseUniversalSamplerCapped('x.dspreset', enc(dashTags), new Map()),
    'Sampler preset declares too many region tags',
    '`<sample-x>` debe contar (el vendor lo casa vía \\b)', tagDetail('x.dspreset')
  );
  console.log('[PASS] 22c. límite de palabra del pre-conteo fiel al vendor');

  // 22d. Propiedad determinista del pre-conteo (sin relojes): con 190k
  // etiquetas debe abortar en la coincidencia MAX+1 y no recorrer el resto.
  // La compuerta no se exporta, así que el único punto de observación es
  // `indexOf`; el vendor no llega a ejecutarse (la compuerta lanza antes), de
  // modo que toda búsqueda de `<sample` registrada es la del pre-conteo.
  const early = buildPresetBomb(
    (i) => `<sample path="s${i}.wav">`,
    '<DecentSampler><groups><group>',
    '</group></groups></DecentSampler>',
    190000
  );
  let stopAt = -1;
  for (let k = 0; k <= MAX_SAMPLER_PRESET_REGIONS; k++) stopAt = early.indexOf('<sample', stopAt + 1);
  assert.ok(stopAt > 0 && stopAt < early.length / 2, 'el fixture debe agotar el tope en su primera mitad');
  const proto = String.prototype as { indexOf: (this: string, search: string, from?: number) => number };
  const nativeIndexOf = proto.indexOf;
  let matches = 0;
  let lastFrom = -1;
  proto.indexOf = function (this: string, search: string, from?: number) {
    const found = nativeIndexOf.call(this, search, from);
    if (search === '<sample') {
      if (found >= 0) matches++;
      lastFrom = Math.max(lastFrom, from ?? 0);
    }
    return found;
  };
  try {
    await assertGateRejects(
      parseUniversalSamplerCapped('r.dspreset', enc(early), new Map()),
      'Sampler preset declares too many region tags',
      '190k etiquetas deben abortar en MAX+1'
    );
  } finally {
    proto.indexOf = nativeIndexOf;
  }
  assert.equal(matches, MAX_SAMPLER_PRESET_REGIONS + 1, 'el pre-conteo debe parar en MAX+1 coincidencias');
  assert.ok(lastFrom <= stopAt, `no debe buscar tras la coincidencia MAX+1 (${lastFrom} > ${stopAt})`);
  console.log(
    `[PASS] 22d. pre-conteo abortado en ${matches} coincidencias (${((lastFrom / early.length) * 100).toFixed(1)}% del fichero)`
  );
}
