// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Import file types (single source of truth)
// Una sola lista de extensiones para triaje, import mixto, modal universal
// y preflight. Añadir un formato aquí lo habilita en los cuatro sitios.
// ─────────────────────────────────────────────────────────

import {
  SUPPORTED_AUDIO_ACCEPT,
  isSupportedAudioFileName,
} from '@abdsynths/shared/formats/neuron';

/** Audio: la lista sale del aceptador del decoder compartido. */
export const AUDIO_EXTENSIONS = SUPPORTED_AUDIO_ACCEPT.split(',').filter((ext) =>
  ext.startsWith('.')
);

/** Contenedores que abren el triaje (antes `TRIAGE_CONTAINER_EXTENSIONS`). */
export const CONTAINER_EXTENSIONS = [
  '.sf2', '.sf3', '.sfz', '.sfpack', '.iso', '.img', '.dsk', '.bin', '.hda', '.out',
  '.efe', '.ede', '.gkh', '.e4b', '.esi', '.exb', '.akp', '.pgm', '.set', '.xpn',
  '.dspreset', '.nki', '.vstpreset', '.fxp', '.zip', '.multisample', '.rx2', '.rex',
  '.rcy', '.adv', '.exs', '.xpm', '.xty', '.xtd', '.talsmpl', '.txprog', '.kmp',
  '.ksf', '.dls', '.krz', '.k25', '.k26', '.x7u', '.x8u', '.x3a', '.fzv', '.fzf',
  '.s3p', '.sxt', '.dwp', '.sbpack', '.zmap', '.prt_omn', '.mxsnd', '.mxgrp',
  '.nicnt', '.model', '.nmpack', '.neuronikmodel', '.nmmodel', '.abdsmpl',
  '.abdsmpl.zip', '.scape', '.sphere', '.script',
];

/** Formatos que el import mixto manda al parser universal. */
export const UNIVERSAL_SAMPLER_EXTENSIONS = [
  '.iso', '.img', '.dsk', '.bin', '.hda', '.out', '.efe', '.ede', '.gkh', '.e4b',
  '.esi', '.exb', '.xpn', '.xpm', '.xty', '.xtd', '.dspreset', '.nki', '.vstpreset',
  '.fxp', '.multisample', '.adv', '.exs', '.talsmpl', '.txprog', '.kmp', '.ksf',
  '.dls', '.qpat', '.tvpst', '.dexpreset', '.grp', '.kit', '.s24',
  '.korgmultisample', '.3wv', '.svz', '.akp', '.pgm', '.set', '.krz', '.k25',
  '.k26', '.x7u', '.x8u', '.x3a', '.fzv', '.fzf', '.synx', '.cmi', '.cmi3', '.vc',
  '.s3p', '.sxt', '.dwp', '.sbpack', '.sbx', '.zmap', '.prt_omn', '.mxsnd',
  '.mxgrp', '.nicnt', '.rx2', '.rex', '.rcy', '.sfpack', '.abdsmpl', '.abdsmpl.zip',
];

/** Ficheros de programa que priman sobre el fichero seleccionado. */
export const PROGRAM_FILE_EXTENSIONS = [
  '.xpm', '.xty', '.xtd', '.adv', '.exs', '.fxp', '.talsmpl', '.txprog', '.kmp',
  '.akp', '.exb', '.e4b', '.esi', '.s3p', '.sxt', '.dwp', '.pgm', '.set',
];

export const KONTAKT_EXTENSIONS = ['.nki', '.nkm', '.nkx', '.nksn', '.nkc', '.nkr'];
export const REX_EXTENSIONS = ['.rx2', '.rex', '.rcy'];

/** Definiciones de texto que se leen sin descomprimir. */
export const TEXT_DEFINITION_EXTENSIONS = [
  '.sfz', '.dspreset', '.exs', '.talsmpl', '.txprog', '.xpm', '.xty', '.xtd',
  '.adv', '.multisample', '.zmap', '.prt_omn', '.cue', '.json', '.nmsession.json',
];

/** Extensiones con dos puntos (se comprueban antes que la última). */
export const MULTI_DOT_EXTENSIONS = ['.abdsmpl.zip', '.nmsession.json'];

/** Extra que solo valida el preflight (imágenes de disco sueltas). */
const PREFLIGHT_ONLY_EXTENSIONS = ['.sf3', '.hfe', '.nrg', '.mdx', '.ima', '.vfd', '.hd', '.hdz'];

/** Unión usada por la compuerta: cualquier lista nueva entra sola aquí. */
export const KNOWN_IMPORT_EXTENSIONS: ReadonlySet<string> = new Set([
  ...AUDIO_EXTENSIONS,
  ...CONTAINER_EXTENSIONS,
  ...UNIVERSAL_SAMPLER_EXTENSIONS,
  ...PROGRAM_FILE_EXTENSIONS,
  ...KONTAKT_EXTENSIONS,
  ...REX_EXTENSIONS,
  ...TEXT_DEFINITION_EXTENSIONS,
  ...MULTI_DOT_EXTENSIONS,
  ...PREFLIGHT_ONLY_EXTENSIONS,
]);

export function isKnownImportExtension(ext: string): boolean {
  return KNOWN_IMPORT_EXTENSIONS.has(ext);
}

/** Extensiones ordenadas y escapadas para construir una regex de fin de nombre. */
export function extensionAlternation(list: readonly string[]): string {
  return [...list]
    .sort((a, b) => b.length - a.length)
    .map((ext) => ext.replace(/\./g, '\\.'))
    .join('|');
}

export function extensionRegex(list: readonly string[]): RegExp {
  return new RegExp(`(${extensionAlternation(list)})$`, 'i');
}

export const PROGRAM_FILE_RE = extensionRegex(PROGRAM_FILE_EXTENSIONS);
export const KONTAKT_FILE_RE = extensionRegex(KONTAKT_EXTENSIONS);
export const REX_FILE_RE = extensionRegex(REX_EXTENSIONS);
export const UNIVERSAL_SAMPLER_RE = extensionRegex(UNIVERSAL_SAMPLER_EXTENSIONS);

export function isSiblingSampleFileName(name: string): boolean {
  return isSupportedAudioFileName(name) || /\.ksf$/i.test(name);
}

export { isSupportedAudioFileName };
