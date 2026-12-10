// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Pre-decompression import gate
// Valida tipo y tamaño con metadatos + una cabecera diminuta, antes de
// reservar el buffer completo o de inflar/descomprimir nada. Los .sfpack
// cifrados se detectan con los 16 bytes de cabecera (flag PASSWORD).
// ─────────────────────────────────────────────────────────

import {
  MULTI_DOT_EXTENSIONS,
  TEXT_DEFINITION_EXTENSIONS,
  isKnownImportExtension,
  isSupportedAudioFileName,
} from './importFileTypes.ts';

/** Cabecera que se lee para identificar el fichero (SFPack necesita 16). */
export const IMPORT_PREFLIGHT_HEADER_BYTES = 64;
/** Techo defensivo: por encima no se reserva el ArrayBuffer completo. */
export const IMPORT_PREFLIGHT_MAX_BYTES = 1024 * 1024 * 1024; // 1 GiB
/** Flags del header SFPack; 0x0004 marca archivo cifrado. */
export const SFPACK_PASSWORD_FLAG = 0x0004;

export type ImportPreflightKind =
  | 'sfpack'
  | 'archive'
  | 'gzip'
  | 'sf2'
  | 'audio'
  | 'text'
  | 'disk'
  | 'binary';

export type ImportPreflightCode =
  | 'empty'
  | 'too-large'
  | 'too-small'
  | 'corrupt'
  | 'mismatch'
  | 'unsupported';

export interface ImportPreflightInput {
  name: string;
  /** `File.size`: se valida sin leer el contenido. */
  size: number;
  /** Primeros `IMPORT_PREFLIGHT_HEADER_BYTES` bytes del fichero. */
  header: ArrayBuffer;
}

export type ImportPreflightResult =
  | { ok: true; kind: ImportPreflightKind; encryptedSfPack: boolean }
  | { ok: false; code: ImportPreflightCode; message: string; hint: string };

export interface PreflightOptions {
  maxBytes?: number;
  /** `false`: un tipo desconocido pasa como binario (lo clasifica el flujo). */
  strict?: boolean;
}

/** Fichero con `File.size` y `slice`, sin acoplarse al DOM. */
export interface PreflightableFile {
  name: string;
  size: number;
  slice(start: number, end: number): Blob;
}

const TEXT_EXTENSIONS = new Set(TEXT_DEFINITION_EXTENSIONS);

function extOf(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() ?? name;
  const lower = base.toLowerCase();
  const multi = MULTI_DOT_EXTENSIONS.find((ext) => lower.endsWith(ext));
  return multi ?? (/\.[a-z0-9]+$/.exec(lower)?.[0] ?? '');
}

function fail(
  code: ImportPreflightCode,
  message: string,
  hint: string
): ImportPreflightResult {
  return { ok: false, code, message, hint };
}

function ok(kind: ImportPreflightKind, encryptedSfPack = false): ImportPreflightResult {
  return { ok: true, kind, encryptedSfPack };
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

function mb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/**
 * Compuerta previa a la descompresión. No lee más allá de `header` y no
 * reserva el buffer completo: los errores llegan con qué hacer a continuación.
 */
export function preflightImportFile(
  input: ImportPreflightInput,
  options: PreflightOptions = {}
): ImportPreflightResult {
  const maxBytes = options.maxBytes ?? IMPORT_PREFLIGHT_MAX_BYTES;
  const name = input.name.trim();
  const ext = extOf(name);
  if (!name || !Number.isFinite(input.size) || input.size <= 0) {
    return fail('empty', 'The file is empty or has no readable size.', 'Pick a non-empty file and try again.');
  }
  if (input.size > maxBytes) {
    return fail(
      'too-large',
      `File is too large (${mb(input.size)} MB, max ${mb(maxBytes)} MB).`,
      'Import the contained programs individually or use a smaller export.'
    );
  }

  const bytes = new Uint8Array(input.header);
  if (bytes.length < 4) {
    return fail(
      'too-small',
      `File is too small to identify (${bytes.length} bytes read).`,
      'The file looks truncated; re-export or download it again.'
    );
  }

  const magic = ascii(bytes, 0, 4);
  const isSfPackMagic = magic === 'SFPK';
  const isZip = magic === 'PK\x03\x04' || magic === 'PK\x05\x06';

  if (ext === '.sfpack' || isSfPackMagic) {
    if (bytes.length < 16) {
      return fail(
        'corrupt',
        `Truncated .sfpack header (${bytes.length} of 16 bytes).`,
        'Re-download the archive; the header is incomplete.'
      );
    }
    if (!isSfPackMagic) {
      return fail(
        'mismatch',
        `"${name}" is named .sfpack but its header is not SFPK.`,
        'Rename the file to its real format or re-export it as .sfpack.'
      );
    }
    const flags = bytes[6] | (bytes[7] << 8);
    return ok('sfpack', (flags & SFPACK_PASSWORD_FLAG) !== 0);
  }

  if (ext === '.sf2' || ext === '.sf3') {
    const form = magic === 'RIFF' && bytes.length >= 12 ? ascii(bytes, 8, 12) : '';
    if (form !== 'sfbk' && form !== 'sf2 ') {
      return fail(
        'mismatch',
        `"${name}" is not a valid SoundFont (expected RIFF/sfbk header).`,
        'Check that the .sf2/.sf3 file is complete and not a renamed ZIP.'
      );
    }
    return ok('sf2');
  }

  if (isZip) return ok('archive');
  if (ext === '.zip') {
    return fail(
      'mismatch',
      `"${name}" is named .zip but its header is not a ZIP archive.`,
      'Rename the file to its real extension or re-zip the folder.'
    );
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return ok('gzip');
  if (isSupportedAudioFileName(ext)) return ok('audio');
  if (TEXT_EXTENSIONS.has(ext)) return ok('text');
  if (isKnownImportExtension(ext)) {
    const disk = ext === '.bin' || ext === '.iso' || ext === '.img';
    return ok(disk ? 'disk' : 'binary');
  }
  // Los flujos de carpeta/mixtos clasifican después: un tipo desconocido se
  // deja pasar como binario para que el clasificador decida, no la compuerta.
  if (options.strict === false) return ok('binary');
  return fail(
    'unsupported',
    `Unsupported file type${ext ? ` "${ext}"` : ''}: no known signature in its header.`,
    'Supported imports include .sf2/.sf3, .sfpack, .zip, sampler programs and disk images.'
  );
}

/** Lee solo la cabecera del File y la pasa por la compuerta. */
export async function preflightFileBeforeRead(
  file: PreflightableFile,
  options: PreflightOptions = {}
): Promise<ImportPreflightResult> {
  let header: ArrayBuffer;
  try {
    header = await file.slice(0, IMPORT_PREFLIGHT_HEADER_BYTES).arrayBuffer();
  } catch {
    return fail('too-small', 'Could not read the file header.', 'Check the file is readable and try again.');
  }
  return preflightImportFile({ name: file.name, size: file.size, header }, options);
}

/** Texto accionable para el banner/toast: qué pasa y qué hacer. */
export function preflightFailureText(result: ImportPreflightResult): string {
  return result.ok ? '' : `${result.message} ${result.hint}`;
}
