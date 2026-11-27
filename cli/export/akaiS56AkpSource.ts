// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Lectura del .AKP original para el bloque Akai-specific
// ─────────────────────────────────────────────────────────
// El preset universal aplana keygroups/zones y pierde envolventes, filtro y
// mute group. Aquí se recupera el programa RIFF APRG (o su entrada dentro de
// un .akp.zip) para que el convertidor pueda emitir el bloque `akaiS56`.

import { basename, extname } from 'node:path';
import { readFileToExactBuffer } from '../intake/fsUtils.ts';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../../src/formats/ZipArchive.ts';
import {
  isAkpData,
  parseAkpProgram,
  type AkpProgram,
} from '@abdsynths/shared/formats/sampler/AkaiAkpFormat.ts';

export async function loadAkpProgramForConversion(filePath: string): Promise<AkpProgram | undefined> {
  const ext = extname(filePath).toLowerCase();
  const bytes = new Uint8Array(readFileToExactBuffer(filePath));

  if (ext === '.akp') {
    if (!isAkpData(bytes)) return undefined;
    return parseAkpProgram(bytes, basename(filePath));
  }

  if (ext !== '.zip') return undefined;

  const index = indexZipArchiveCapped(bytes);
  const entry = index.find((e) => e.path.toLowerCase().endsWith('.akp'));
  if (!entry) return undefined;
  const akpBytes = await extractZipEntryCapped(bytes, entry);
  if (!isAkpData(akpBytes)) return undefined;
  return parseAkpProgram(akpBytes, basename(entry.path));
}
