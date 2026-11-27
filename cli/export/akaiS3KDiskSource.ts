// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — imagen S3000/.P3 -> bloque `akaiS3K`
// ─────────────────────────────────────────────────────────
// El disco se lee como oráculo de datos: solo se interpretan los campos del
// contrato propio. No se decodifica PCM; los WAV hermanos siguen siendo los que
// viajan al .abdbank. Lo que no se sabe queda declarado como `sin medir`.

import { extname } from 'node:path';
import { readFileToExactBuffer } from '../intake/fsUtils.ts';
import { isAkaiS950DiskImage } from '../../src/core/abdbank/akaiS950Bank.ts';
import {
  isAkaiS3KImage,
  parseAkaiS3KProgram,
  parseAkaiS3KProgramFile,
  type AkaiS3KProgramSource,
} from '../../src/core/abdbank/akaiS3KBank.ts';

const DISK_EXTS = new Set(['.img', '.ima', '.bin', '.dat']);
const P3_EXTS = new Set(['.p3']);

export async function loadAkaiS3KProgramForConversion(
  filePath: string
): Promise<AkaiS3KProgramSource | undefined> {
  const ext = extname(filePath).toLowerCase();
  const bytes = new Uint8Array(readFileToExactBuffer(filePath));

  if (P3_EXTS.has(ext))
    return parseAkaiS3KProgramFile(bytes);

  if (!DISK_EXTS.has(ext) || isAkaiS950DiskImage(bytes) || !isAkaiS3KImage(bytes))
    return undefined;
  return parseAkaiS3KProgram(bytes);
}
