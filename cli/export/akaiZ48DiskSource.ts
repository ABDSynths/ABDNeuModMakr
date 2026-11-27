// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — descriptor `.z48.json` -> bloque `akaiZ48`
// ─────────────────────────────────────────────────────────
// No se lee ninguna ROM ni imagen de disco: la fuente es un descriptor JN
// data-only que acompaña a los WAV. Cualquier ley física queda `sin medir`.

import { readFileToExactBuffer } from '../intake/fsUtils.ts';
import {
  parseAkaiZ48ProgramJson,
  type AkaiZ48ProgramSource,
} from '../../src/core/abdbank/akaiZ48Bank.ts';

export async function loadAkaiZ48ProgramForConversion(
  filePath: string
): Promise<AkaiZ48ProgramSource | undefined> {
  if (!filePath.toLowerCase().endsWith('.z48.json')) return undefined;
  return parseAkaiZ48ProgramJson(new Uint8Array(readFileToExactBuffer(filePath)));
}
