// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: ZIP / disk multi-program selection
// ─────────────────────────────────────────────────────────

import { openProgramPicker } from './programPicker.ts';
import type { ImportModalHost } from './types.ts';

/** Imágenes de disco virtual (el vendor las detecta además por contenido). */
const DISK_EXT = 'iso|img|dsk|bin|hda|out|efe|ede|gkh|e4b|esi|exb';
const DISK_RE = new RegExp(`\\.(${DISK_EXT})$`, 'i');
/** Contenedores multi-programa: los discos más `.zip`/`.xpn`. */
const MULTI_PROGRAM_RE = new RegExp(`\\.(zip|xpn|${DISK_EXT})$`, 'i');

/**
 * `true` si se abrió el selector multi-programa (el llamador debe parar),
 * `false` si el contenedor expone un único programa (se parsea normalmente).
 */
export async function handleZipProgramSelection(
  host: ImportModalHost,
  filename: string,
  buffer: ArrayBuffer,
  decodedWavBuffer: ArrayBuffer | undefined,
  siblings?: ReadonlyMap<string, Uint8Array>
): Promise<boolean> {
  if (!MULTI_PROGRAM_RE.test(filename)) {
    return false;
  }

  const importers = host.context.importers;
  const programs = await importers.listZipSamplerProgramsCapped(filename, buffer, siblings);
  if (programs.length <= 1) {
    return false;
  }

  openProgramPicker(host, {
    fileName: filename,
    format: DISK_RE.test(filename) ? 'disk' : filename.toLowerCase().endsWith('.xpn') ? 'mpc' : 'zip',
    items: programs.map((p) => ({
      id: p.id,
      index: p.index,
      name: p.name,
      regionCount: p.regionCount,
      detail: p.detail,
      folderPath: p.entryPath || p.id,
    })),
    selectProgram: (programId) =>
      importers.parseUniversalSamplerCapped(filename, buffer, siblings, decodedWavBuffer, programId),
    batchFile: { name: filename, buffer },
  });
  return true;
}
