// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — imagen S900/S950 -> bloque `akaiS950`
// ─────────────────────────────────────────────────────────
// El disco se lee como oráculo de datos: solo se interpretan los campos del
// contrato propio. No se decodifica PCM 12-bit; los WAV hermanos siguen siendo
// los que viajan al .abdbank.

import { extname } from 'node:path';
import { readFileToExactBuffer } from '../intake/fsUtils.ts';
import {
  isAkaiS950DiskImage,
  parseAkaiS950Program,
  type AkaiS950ProgramSource,
} from '../../src/core/abdbank/akaiS950Bank.ts';
import { extractHfeImage, looksAkaiHfe } from '../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiHfe.ts';

const DISK_EXTS = new Set(['.img', '.ima', '.bin', '.dat', '.hfe']);

export async function loadAkaiS950ProgramForConversion(
  filePath: string
): Promise<AkaiS950ProgramSource | undefined> {
  if (!DISK_EXTS.has(extname(filePath).toLowerCase())) return undefined;
  const raw = new Uint8Array(readFileToExactBuffer(filePath));
  const bytes = looksAkaiHfe(raw) ? extractHfeImage(raw)?.data : raw;
  if (!bytes || !isAkaiS950DiskImage(bytes)) return undefined;
  return parseAkaiS950Program(bytes);
}
