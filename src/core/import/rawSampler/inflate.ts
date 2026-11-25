import { MAX_SAMPLER_DEFINITION_TEXT_BYTES } from './gates.ts';

/**
 * S6.7c — `.adv` con límite de inflado (red-team 2026-11-06, ola 8).
 * S6.7d — lo mismo para `.xpm`/`.xty`/`.xtd` MPC3 (ola 9): su `gunzip`
 * tampoco tiene tope (medido: 28 KB → 9,4 MB de JSON + 68 MB RSS, PASA).
 *
 * `unpackAbletonAdvXml` (vendor) infla gzip con `inflateRaw` SIN tope:
 * 217 KB → 55 MB de XML medidos sin que saltase ninguna compuerta
 * (el ISIZE del trailer ni se lee). Bomba clásica de ratio ~260:1+.
 *
 * Se infla aquí con `DecompressionStream` contando bytes y abortando al
 * superar el mismo tope de texto (8 MB); si cabe se pasa el XML ya
 * inflado como string al vendor (acepta string y no re-infla), con lo que
 * le aplican el pre-conteo y los topes de texto/regiones igual que al
 * resto. `DecompressionStream` ya lo usa el vendor (Kontakt/MPC-XPM) y el
 * proyecto exige Node ≥ 18: sin riesgo nuevo de plataforma.
 */
export async function inflateGzipTextCapped(filename: string, data: Uint8Array<ArrayBuffer>): Promise<string> {
  const ds = new DecompressionStream('gzip');
  const writePromise = (async () => {
    const writer = ds.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      await writer.close();
    }
  })();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    const reader = ds.readable.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SAMPLER_DEFINITION_TEXT_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error(
          `Sampler preset inflates too large (${filename}: >${MAX_SAMPLER_DEFINITION_TEXT_BYTES} bytes from ${data.byteLength} compressed)`
        );
      }
      chunks.push(value);
    }
  } finally {
    await writePromise.catch(() => undefined);
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(out);
}
