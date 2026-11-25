// Binary/preset builders used by the decoder-fuzz parts.

// ── Parte 6 (red-team 2026-11-06, ola 3): decodificadores de audio. ──
// WAV/AIFF/FLAC puros están acotados por los bytes reales, pero SF2 confía
// en `smpl/subSize` (u32 sin acotar) + `shdr.end` (u32 sin acotar) y CAF en
// `framesPerPacket` (multiplicador u32) + `numChannels` (u32 sin tope).
// Bombas construidas de verdad; la de SF2 tumbaba el proceso pre-fix
// (344 bytes → RSS +573 MB medidos).

export function u32le(v: number): Uint8Array {
  const d = new DataView(new ArrayBuffer(4));
  d.setUint32(0, v >>> 0, true);
  return new Uint8Array(d.buffer);
}

export function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, c) => n + c.byteLength, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of parts) {
    out.set(c, p);
    p += c.byteLength;
  }
  return out;
}

export function riffChunk(id: string, data: Uint8Array): Uint8Array {
  const head = new Uint8Array(8);
  head.set(new TextEncoder().encode(id), 0);
  new DataView(head.buffer).setUint32(4, data.byteLength, true);
  return concatBytes([head, data, new Uint8Array(data.byteLength & 1)]);
}

export function riffList(type: string, subs: Uint8Array[]): Uint8Array {
  return riffChunk('LIST', concatBytes([new TextEncoder().encode(type), ...subs]));
}

export function sf2Rec38(pbagNdx: number): Uint8Array {
  const r = new Uint8Array(38);
  new DataView(r.buffer).setUint16(24, pbagNdx, true);
  return r;
}

export function sf2Bag(genNdx: number): Uint8Array {
  const r = new Uint8Array(4);
  new DataView(r.buffer).setUint16(0, genNdx, true);
  return r;
}

export function sf2Gen(oper: number, amount: number): Uint8Array {
  const r = new Uint8Array(4);
  const v = new DataView(r.buffer);
  v.setUint16(0, oper, true);
  v.setUint16(2, amount, true);
  return r;
}

export function sf2Inst22(ibagNdx: number): Uint8Array {
  const r = new Uint8Array(22);
  new DataView(r.buffer).setUint16(20, ibagNdx, true);
  return r;
}

export function sf2Shdr(name: string, start: number, end: number, rate: number): Uint8Array {
  const r = new Uint8Array(46);
  r.set(new TextEncoder().encode(name.padEnd(20, ' ').slice(0, 20)), 0);
  const v = new DataView(r.buffer);
  v.setUint32(20, start >>> 0, true);
  v.setUint32(24, end >>> 0, true);
  v.setUint32(28, start >>> 0, true);
  v.setUint32(32, end >>> 0, true);
  v.setUint32(36, rate >>> 0, true);
  return r;
}

/** `.sf2` mínimo válido con tamaños parametrizables (bomba o legítimo). */
export function buildSf2File(smplDeclared: number, smplReal: number, shdrEnd: number, rate = 44100): Uint8Array {
  const sdta = riffList('sdta', [
    concatBytes([new TextEncoder().encode('smpl'), u32le(smplDeclared), new Uint8Array(smplReal)]),
  ]);
  const pdta = riffList('pdta', [
    riffChunk('phdr', concatBytes([sf2Rec38(0), sf2Rec38(1)])),
    riffChunk('pbag', concatBytes([sf2Bag(0), sf2Bag(1)])),
    riffChunk('pgen', sf2Gen(41, 0)),
    riffChunk('inst', concatBytes([sf2Inst22(0), sf2Inst22(1)])),
    riffChunk('ibag', concatBytes([sf2Bag(0), sf2Bag(1)])),
    riffChunk('igen', sf2Gen(53, 0)),
    riffChunk('shdr', concatBytes([sf2Shdr('evil', 0, shdrEnd, rate), new Uint8Array(46)])),
  ]);
  const chunks = concatBytes([sdta, pdta]);
  const out = new Uint8Array(12 + chunks.byteLength);
  out.set(new TextEncoder().encode('RIFF'), 0);
  new DataView(out.buffer).setUint32(4, 4 + chunks.byteLength, true);
  out.set(new TextEncoder().encode('sfbk'), 8);
  out.set(chunks, 12);
  return out;
}

export function cafChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.byteLength);
  out.set(new TextEncoder().encode(type), 0);
  new DataView(out.buffer).setUint32(8, data.byteLength, false);
  out.set(data, 12);
  return out;
}

/** `.caf` mínimo con `desc` parametrizable (bomba o legítimo). */
export function buildCafFile(framesPerPacket: number, numChannels: number, dataLen: number): Uint8Array {
  const desc = new Uint8Array(32);
  const v = new DataView(desc.buffer);
  v.setFloat64(0, 44100, false);
  desc.set(new TextEncoder().encode('lpcm'), 8);
  v.setUint32(16, 0, false);
  v.setUint32(20, framesPerPacket >>> 0, false);
  v.setUint32(24, numChannels >>> 0, false);
  v.setUint32(28, 16, false);
  const head = new Uint8Array(8);
  head.set(new TextEncoder().encode('caff'), 0);
  head[5] = 1;
  return concatBytes([head, cafChunk('desc', desc), cafChunk('data', new Uint8Array(4 + dataLen))]);
}

// ── Parte 7 (red-team 2026-11-06, ola 5): bomba cuadrática SFZ. ──
// El vendor fusiona `{...global, ...master, ...group, ...region}` POR REGIÓN
// sin acotar opcodes/bloque: N opcodes × R regiones = R×N copias.
// Bomba real: 232 KB → RSS 84→1767 MB en 26 s (medido pre-fix).

export function buildSfzQuadro(globalOpcodes: number, regions: number): string {
  let g = '<global>';
  for (let i = 0; i < globalOpcodes; i++) g += ` k${String(i).padStart(5, '0')}=1`;
  let r = '';
  for (let i = 0; i < regions; i++) r += '<region>sample=a.wav key=60\n';
  return g + '\n' + r;
}

// ── Parte 8 (red-team 2026-11-06, ola 6): presets-monstruo (.dspreset/.nki). ──
// El vendor parsea definiciones de texto sin tope de tamaño y devuelve
// `regions` sin tope: un `.nki` de 31 MB con 200k `<zone>` se parseaba entero
// (1,6 s) y sus 200k regiones fluían a `session.zones` → UI muerta.
// La compuerta vive en `parseUniversalSamplerCapped` (texto > 8 MB y
// > 16384 regiones; los `.nki` binarios cifrados no huelen a texto y no se tocan).

export function buildNkiZones(n: number): Uint8Array {
  let s = '<?xml version="1.0"?><kontakt-instrument name="evil">';
  for (let i = 0; i < n; i++) s += `<zone sample="s${i}.wav" rootKey="60" lowKey="0" highKey="127"/>`;
  return new TextEncoder().encode(s + '</kontakt-instrument>');
}

export function buildDsSamples(n: number): Uint8Array {
  let s = '<?xml version="1.0"?><DecentSampler><groups><group>';
  for (let i = 0; i < n; i++) s += `<sample path="s${i}.wav" rootNote="60" loNote="0" hiNote="127"/>`;
  return new TextEncoder().encode(s + '</group></groups></DecentSampler>');
}

/** Etiquetas de región repetidas SIN cerrar: la forma que disparaba el parse caro del vendor. */
export function buildPresetBomb(open: (i: number) => string, head: string, tail: string, n: number): string {
  let s = '<?xml version="1.0"?>' + head;
  for (let i = 0; i < n; i++) s += open(i);
  return s + tail;
}
