import {
  listZipSamplerPrograms,
  type ArchiveSamplerProgramInfo,
} from '@abdsynths/shared/formats/sampler/rawSamplerParsers.ts';
import { inspectAbdbankBytes } from '../../abdbank/reader.ts';

import { unwrapAkaiBinBufferWithCue } from './akaiCue.ts';
import { isNestedContainer } from './nested.ts';
import { assertZipContentsSafe } from './sweep.ts';

/**
 * `listZipSamplerPrograms` con compuerta S6.7f: el listado del vendor
 * extrae y parsea entradas (incl. gunzip de `.xpm`) sin topes; el barrido
 * previo lo deja probadamente acotado antes de delegar.
 *
 * S6.7k: el vendor también lista imágenes de disco (`.iso`/`.img`/…)
 * y contenedores con magia ZIP aunque la extensión no sea `.zip` — el
 * despacho es por contenido, no por extensión.
 */
export async function listZipSamplerProgramsCapped(
  filename: string,
  data: ArrayBuffer,
  siblings?: ReadonlyMap<string, Uint8Array>,
): Promise<ArchiveSamplerProgramInfo[]> {
  const bytes = new Uint8Array(data);
  const lowerName = filename.toLowerCase();

  if (lowerName.endsWith('.abdbank')) {
    const summary = await inspectAbdbankBytes(bytes);
    const progs: ArchiveSamplerProgramInfo[] = [];
    let idx = 0;
    for (const t of summary.tones) {
      progs.push({
        id: t.id,
        index: idx++,
        name: t.name,
        format: 'abdsmpl',
        detail: t.category,
      });
    }
    for (const k of summary.drumKits) {
      progs.push({
        id: k.id,
        index: idx++,
        name: k.name,
        format: 'abdsmpl',
        detail: 'Drum Kit',
      });
    }
    return progs;
  }

  if (isNestedContainer(lowerName, bytes)) {
    await assertZipContentsSafe(filename, bytes);
  }
  const payload = unwrapAkaiBinBufferWithCue(filename, data, siblings) ?? data;
  return listZipSamplerPrograms(filename, payload);
}
