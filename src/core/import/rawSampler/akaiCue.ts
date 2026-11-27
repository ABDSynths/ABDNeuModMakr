// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai .bin + .cue pairing for the import flow
// ─────────────────────────────────────────────────────────
// Un dump .bin de CD Akai solo se puede interpretar si su hoja .cue dice qué
// pistas son de datos y dónde empiezan. El lector de contenedores exige ese
// texto; aquí se empareja por nombre (stem o FILE declarado) y se aplana antes
// de entregar el buffer al parser genérico.

import { unwrapAkaiDiskImage } from '@abdsynths/shared/formats/sampler/AkaiDiskContainer.ts';
import { isSiblingSampleFileName } from '../importFileTypes.ts';

const CUE_RE = /\.cue$/i;
const BIN_RE = /\.bin$/i;

function baseName(name: string): string {
  return name.replace(/\\/g, '/').split('/').pop() ?? name;
}

/** Stem en minúsculas, sin extensión: empareja `.bin` y `.cue` del mismo lote. */
function stem(name: string): string {
  return baseName(name).toLowerCase().replace(/\.[^.]+$/, '');
}

/** Nombre que la hoja declara en su línea FILE, en minúsculas. */
function cueFileTarget(text: string): string {
  const match = /^\s*FILE\s+"?([^"\r\n]+)"?/im.exec(text);
  return match ? baseName(match[1].trim()).toLowerCase() : '';
}

/**
 * Texto del .cue que acompaña al .bin: mismo stem o el nombre declarado en
 * FILE. Solo empareja por nombre; con varios candidatos no adivina.
 */
export function findCueSheet(
  filename: string,
  siblings?: ReadonlyMap<string, Uint8Array>
): string | undefined {
  if (!BIN_RE.test(filename) || !siblings) return undefined;
  const bin = baseName(filename).toLowerCase();
  const binStem = stem(filename);
  for (const [name, bytes] of siblings) {
    if (!CUE_RE.test(name)) continue;
    const text = new TextDecoder().decode(bytes);
    if (stem(name) === binStem || cueFileTarget(text) === bin) return text;
  }
  return undefined;
}

/**
 * `.bin` que acompaña a un `.cue` del mismo lote (stem o FILE). Devuelve
 * undefined cuando lo seleccionado no es un .cue o no hay bin emparejado.
 */
export function pairedBinName(
  selectedName: string,
  names: readonly string[]
): string | undefined {
  if (!CUE_RE.test(selectedName)) return undefined;
  const cueStem = stem(selectedName);
  for (const name of names) {
    if (BIN_RE.test(name) && stem(name) === cueStem) return name;
  }
  return undefined;
}

/** Aplana el .bin con su .cue; undefined sin pareja o si no es una imagen Akai. */
function unwrapAkaiBinWithCue(
  filename: string,
  data: ArrayBuffer | Uint8Array,
  siblings?: ReadonlyMap<string, Uint8Array>
): Uint8Array | undefined {
  const cueSheet = findCueSheet(filename, siblings);
  if (!cueSheet) return undefined;
  return unwrapAkaiDiskImage(data, { cueSheet })?.data;
}

/**
 * La misma vista como ArrayBuffer para el vendor, sin copiarla cuando ya
 * ocupa el buffer entero (solo se recorta si es un subrango real).
 */
function viewBuffer(bytes: Uint8Array): ArrayBuffer {
  const { buffer, byteOffset, byteLength } = bytes;
  if (byteOffset === 0 && byteLength === buffer.byteLength) return buffer as ArrayBuffer;
  return buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer;
}

/** Fichero del lote: solo hace falta su nombre y la lectura del buffer. */
export type NamedBufferFile = { name: string; arrayBuffer(): Promise<ArrayBuffer> };

/** Lo que el modal entrega al parser: el mapa y si el .bin trajo su hoja. */
export type ImportSiblings = {
  siblings: Map<string, Uint8Array>;
  binWithCue: boolean;
};

/**
 * Siblings que viajan al parser, tal como los construye el flujo de import:
 * muestras del programa primario y, solo cuando el primario es un `.bin`, su
 * `.cue` (aunque lo seleccionado fuera la hoja). Sin pareja, `binWithCue` es
 * false y el `.bin` sigue la ruta antigua sin mapa.
 */
export async function collectImportSiblings(
  filename: string,
  files: readonly NamedBufferFile[]
): Promise<ImportSiblings> {
  const isBin = BIN_RE.test(filename);
  const siblings = new Map<string, Uint8Array>();
  for (const f of files) {
    const isCue = CUE_RE.test(f.name);
    if (!isSiblingSampleFileName(f.name) && !(isBin && isCue)) continue;
    siblings.set(f.name, new Uint8Array(await f.arrayBuffer()));
  }
  return { siblings, binWithCue: isBin && findCueSheet(filename, siblings) !== undefined };
}

/** Aplanado listo para el vendor; undefined sin pareja o si no es Akai. */
export function unwrapAkaiBinBufferWithCue(
  filename: string,
  data: ArrayBuffer | Uint8Array,
  siblings?: ReadonlyMap<string, Uint8Array>
): ArrayBuffer | undefined {
  const flat = unwrapAkaiBinWithCue(filename, data, siblings);
  return flat ? viewBuffer(flat) : undefined;
}
