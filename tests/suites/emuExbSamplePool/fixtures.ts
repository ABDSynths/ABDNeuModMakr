// ─────────────────────────────────────────────────────────
// Emulator X fixtures — .ebl SamplePool samples and .exb E5P1 presets
// Módulo interno de tests/emu_exb_samplepool.test.ts: los constructores
// byte a byte no caben en la entrada de la suite (techo de 200 líneas).
// ─────────────────────────────────────────────────────────

import {
  writeAscii,
  writeU16LE,
  writeU32LE,
  writeU16BE,
  writeU32BE,
} from '../../support/samplerBytes.ts';

/**
 * `.ebl` con el layout real de dos cabeceras: FORM/E5B0, un TOC2 cuyo tamaño
 * declarado (78) termina justo en el E5S1 de cabecera 4, el E5S1 de cabecera 3
 * anidado dentro del TOC2 (apunta a la cabecera 4 con un u32BE en +28) y la
 * cola PCM16. El lector camina hasta la cabecera 4 y toma índice +0, nombre +6,
 * frames +78, tasa +106 y PCM +190 del cuerpo de esa cabecera. Mono: el lector
 * no tiene campo de canales.
 */
export function makeEbl(
  index: number,
  name: string,
  sampleRate: number,
  pcm: number[]
): Uint8Array<ArrayBuffer> {
  const pcmBytes = pcm.length * 2;
  const header4 = 98;
  const body = header4 + 8; // 106: primer byte tras la cabecera del chunk E5S1
  const audioStart = body + 190; // 296
  const buf = new Uint8Array(audioStart + pcmBytes);
  writeAscii(buf, 0, 'FORM');
  writeU32BE(buf, 4, buf.length - 8);
  writeAscii(buf, 8, 'E5B0');
  writeAscii(buf, 12, 'TOC2');
  writeU32BE(buf, 16, header4 - 20); // el TOC2 llega hasta la cabecera 4
  writeAscii(buf, 20, 'E5S1'); // cabecera 3
  writeU32BE(buf, 24, buf.length - 28);
  writeU32BE(buf, 28, header4);
  for (let i = 0; i < name.length; i++) buf[34 + i * 2] = name.charCodeAt(i);
  writeAscii(buf, header4, 'E5S1'); // cabecera 4: la que recorre el lector
  writeU32BE(buf, header4 + 4, 190 + pcmBytes);
  writeU16BE(buf, body, index);
  for (let i = 0; i < name.length; i++) buf[body + 6 + i * 2] = name.charCodeAt(i);
  writeU32LE(buf, body + 78, pcm.length);
  writeU32LE(buf, body + 106, sampleRate);
  for (let i = 0; i < pcm.length; i++) writeU16LE(buf, audioStart + i * 2, pcm[i] & 0xffff);
  return buf;
}

/**
 * `.exb` con un E5P1 cuyo cuerpo lleva una voz por sample, cada una con una
 * sola zona que apunta a su sample del SamplePool. El nombre cae en el campo
 * UTF-16 que solapa el contador de voces (body+20), así que el recorrido
 * termina en el límite del chunk en vez de inventar voces de más.
 */
export function makeExbWithPreset(
  zones: Array<{ sampleIdx: number; rootKey: number; lowKey: number; highKey: number }>
): Uint8Array<ArrayBuffer> {
  const voiceBytes = 284;
  const zoneBytes = 22;
  const stride = voiceBytes + zoneBytes;
  const body = new Uint8Array(82 + zones.length * stride);
  writeU16BE(body, 0, 0);
  const presetName = 'Kit 1';
  for (let i = 0; i < presetName.length; i++) {
    writeU16LE(body, 14 + i * 2, presetName.charCodeAt(i));
  }
  zones.forEach((zone, v) => {
    const voice = 82 + v * stride;
    writeU16BE(body, voice + 2, stride);
    body[voice + 17] = 127;
    body[voice + 21] = 127;
    body[voice + 54] = 0xfa; // -6 dB
    const entry = voice + voiceBytes;
    body[entry + 2] = zone.lowKey;
    body[entry + 5] = zone.highKey;
    body[entry + 6] = 10;
    body[entry + 9] = 100;
    writeU16BE(body, entry + 10, zone.sampleIdx);
    body[entry + 14] = zone.rootKey;
  });
  const exb = new Uint8Array(20 + body.length);
  writeAscii(exb, 0, 'FORM');
  writeU32BE(exb, 4, exb.length - 8);
  writeAscii(exb, 8, 'E5B0');
  writeAscii(exb, 12, 'E5P1');
  writeU32BE(exb, 16, body.length);
  exb.set(body, 20);
  return exb;
}
