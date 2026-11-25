import { extractIso9660Entries } from '@abdsynths/shared/formats/sampler/IsoFormatIdentifier.ts';

import {
  APP_MAX_ZIP_TOTAL_BYTES,
  assertZipIndexWithinCaps,
  extractZipEntryCapped,
  indexZipArchiveCapped,
} from '../../../formats/ZipArchive.ts';
import {
  ALWAYS_TEXT_EXTENSIONS,
  CAPPED_GZIP_EXTENSIONS,
  KNOWN_TEXT_EXTENSIONS,
  MAX_SAMPLER_DEFINITION_TEXT_BYTES,
  assertRegionTagCountSafe,
  looksLikeTextDefinition,
} from './gates.ts';
import { inflateGzipTextCapped } from './inflate.ts';
import {
  MAX_NESTED_ZIP_DEPTH,
  NESTED_CONTAINER_EXTENSIONS,
  isGateError,
  isGzipMagicBytes,
  isIsoMagicBytes,
  isZipMagicBytes,
  type SweepBudget,
} from './nested.ts';

async function assertSweptEntryBytes(
  entryPath: string,
  entryBytes: Uint8Array,
  topFilename: string,
  depth: number,
  budget: SweepBudget,
): Promise<void> {
  const lowerPath = entryPath.toLowerCase();
  if (NESTED_CONTAINER_EXTENSIONS.some((e) => lowerPath.endsWith(e))) {
    await assertNestedContainerBytes(entryPath, entryBytes, topFilename, depth + 1, budget);
    return;
  }
  if (CAPPED_GZIP_EXTENSIONS.some((e) => lowerPath.endsWith(e))) {
    if (isGzipMagicBytes(entryBytes)) {
      await inflateGzipTextCapped(entryPath, new Uint8Array(entryBytes));
    } else if (entryBytes.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      // S6.7g: sin magia el vendor lo decodifica como texto igualmente.
      throw new Error(
        `Sampler definition too large (${entryPath} nested in ${topFilename}: ${entryBytes.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    return;
  }
  if (ALWAYS_TEXT_EXTENSIONS.some((e) => lowerPath.endsWith(e))) {
    if (entryBytes.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      throw new Error(
        `Sampler definition too large (${entryPath} nested in ${topFilename}: ${entryBytes.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    assertRegionTagCountSafe(entryPath, new TextDecoder('utf-8').decode(entryBytes));
    return;
  }
  if (KNOWN_TEXT_EXTENSIONS.some((e) => lowerPath.endsWith(e))) {
    if (looksLikeTextDefinition(entryBytes) && entryBytes.byteLength > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
      throw new Error(
        `Sampler definition too large (${entryPath} nested in ${topFilename}: ${entryBytes.byteLength} bytes, max ${MAX_SAMPLER_DEFINITION_TEXT_BYTES})`
      );
    }
    assertRegionTagCountSafe(entryPath, new TextDecoder('utf-8').decode(entryBytes));
  }
}

/**
 * S6.7f — pre-barrido anti-ZIP-anidado (red-team 2026-11-06, ola 11).
 *
 * El vendor, al recibir un `.zip`/`.xpn`, indexa y extrae CADA entrada con
 * `extractZipEntry` sin tope propio: las compuertas S6.7/S6.7b/S6.7c/S6.7d
 * solo miraban el fichero exterior, así que un `.dspreset` con 190k
 * etiquetas sin cerrar metido en un `.xpn` de 4 MB esquivaba el pre-conteo
 * y colgaba el hilo > 100 s (cuadrático verificado: 2k→93 ms, 8k→1,5 s,
 * 20k→7,2 s, 190k→horas), y un `.xpm` gzip anidado se inflaba sin tope.
 *
 * El barrido replica las compuertas planas por entrada (índice S6.1 +
 * texto 8 MB + pre-conteo + inflado gzip acotado como ensayo: si cabe, el
 * re-inflado del vendor ya está probado acotado) y recurre en `.zip`/`.xpn`
 * anidados — justo los que el vendor recurre internamente — con tope de
 * profundidad. Las entradas de audio se saltan: su inflado lo acotan los
 * topes S6.1 por cabecera y su decodificación las compuertas de la ola 4.
 *
 * S6.7k — despacho de contenedor anidado por CONTENIDO, no por extensión.
 * El vendor recurre por extensión (cualquiera de
 * `NESTED_CONTAINER_EXTENSIONS`); aquí se inspecciona la magia real:
 * ZIP → índice + topes S6.1 + barrido por entrada; ISO-9660 → se enumeran
 * sus ficheros (paseo lineal acotado por el tamaño de la imagen) y se les
 * aplica la misma batería por nombre — el vendor también recurre a los
 * contenedores que haya dentro. Otra imagen de disco (Akai/E-mu/Roland/
 * Ensoniq/Yamaha/Casio) o contenido desconocido: el vendor solo ejecuta
 * sniffers lineales y lista programas (sin inflados ni parses en línea),
 * así que se acepta sin más — igual que antes se aceptaba el `.iso`.
 * Ilegible/corrupto → se ignora (el vendor lo envuelve en try/catch);
 * compuerta violada sobre contenido reconocido → se propaga (fail-closed).
 */
async function assertNestedContainerBytes(
  name: string,
  bytes: Uint8Array,
  topFilename: string,
  depth: number,
  budget: SweepBudget,
): Promise<void> {
  if (depth > MAX_NESTED_ZIP_DEPTH) {
    throw new Error(
      `Sampler archive nested too deep (${name} nested in ${topFilename}, max ${MAX_NESTED_ZIP_DEPTH})`
    );
  }
  if (isZipMagicBytes(bytes)) {
    let index;
    try {
      index = indexZipArchiveCapped(bytes);
    } catch {
      return; // No es un ZIP legible: el vendor tampoco lo indexaría.
    }
    assertZipIndexWithinCaps(index);
    for (const entry of index) {
      let entryBytes: Uint8Array;
      try {
        // S6.7l: extracción acotada — un `uncompressedSize` mentiroso ya no
        // infla GBs en el propio barrido; el total REAL también se acota.
        entryBytes = await extractZipEntryCapped(bytes, entry);
      } catch (e) {
        if (isGateError(e)) throw e;
        continue; // Entrada corrupta: el vendor la salta al listar.
      }
      budget.actualTotal += entryBytes.byteLength;
      if (budget.actualTotal > APP_MAX_ZIP_TOTAL_BYTES) {
        throw new Error(
          `ZIP total too large (${budget.actualTotal} actual bytes swept in ${topFilename}, max ${APP_MAX_ZIP_TOTAL_BYTES})`
        );
      }
      await assertSweptEntryBytes(entry.path, entryBytes, topFilename, depth, budget);
    }
    return;
  }
  if (isIsoMagicBytes(bytes)) {
    let isoEntries: Map<string, Uint8Array>;
    try {
      isoEntries = extractIso9660Entries(bytes);
    } catch (e) {
      if (isGateError(e)) throw e;
      return; // ISO ilegible: el vendor la ignora.
    }
    for (const [norm, fileBytes] of isoEntries) {
      await assertSweptEntryBytes(norm, fileBytes, topFilename, depth, budget);
    }
  }
  // Otra imagen / opaco: sin trabajo en línea en el vendor. Nada que barrer.
}

export async function assertZipContentsSafe(
  filename: string,
  zipBytes: Uint8Array,
  depth = 0,
): Promise<void> {
  await assertNestedContainerBytes(filename, zipBytes, filename, depth, { actualTotal: 0 });
}
