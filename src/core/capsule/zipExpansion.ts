// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule container expansion (S6.1 / S6.2 / S6.7l-m)
// ─────────────────────────────────────────────────────────

import { parseZipArchiveCapped } from '../../formats/ZipArchive.ts';

function isUnsafeZipPath(p: string): boolean {
  const norm = p.replace(/\\/g, '/');
  return (
    norm.length === 0 ||
    norm.length > 512 ||
    norm.startsWith('/') ||
    /^[a-zA-Z]:[\\/]/.test(norm) ||
    norm.split('/').includes('..') ||
    norm.includes('\0')
  );
}

/**
 * S6.7m (ola 19): expansión recursiva acotada. El `parseModelFileSet`
 * del vendor re-expande todo `.zip` que le llegue con su `parseZipArchive`
 * síncrono SIN topes (medido: 408 KB → 800 MB RSS en 2,3 s): un `.zip`
 * anidado que sobreviviera aquí cruzaría la frontera sin compuerta. Por
 * eso se expande hasta profundidad 3 y lo no-expandible se DESCARTA (nunca
 * llega crudo al vendor); más `expandedFiles` para que el fallback de los
 * llamadores use ficheros ya expandidos, no el `.zip` original.
 */
export async function expandCapsuleContainers(
  inputFiles: readonly { name: string; data: Uint8Array }[]
): Promise<{ name: string; data: Uint8Array }[]> {
  const expanded: { name: string; data: Uint8Array }[] = [];

  const expandRecursive = async (
    name: string,
    data: Uint8Array,
    depth: number
  ): Promise<void> => {
    const lowerName = name.toLowerCase();
    if ((lowerName.endsWith('.zip') || lowerName.endsWith('.nmpack')) && depth <= 3) {
      // S6.1 + S6.7l: compuerta por cabecera e inflado acotado (anti-mentira
      // de `uncompressedSize`: la salida real nunca supera el tope).
      let unzipped;
      try {
        unzipped = await parseZipArchiveCapped(data);
      } catch (e) {
        // S6.7m: contenedor no expandible (corrupto o bomba) → se RECHAZA,
        // no se recorta ni se pasa crudo al vendor (doctrina fail-closed).
        throw new Error(
          `Nested container '${name}' was not expanded within caps: ${(e as Error).message}`
        );
      }
      for (const u of unzipped) {
        if (isUnsafeZipPath(u.path)) continue; // S6.2 Zip-Slip: ignora entradas con .. o absolutas
        await expandRecursive(u.path, u.data, depth + 1);
      }
      return;
    }
    expanded.push({ name, data });
  };

  for (const f of inputFiles) {
    await expandRecursive(f.name, f.data, 0);
  }
  return expanded;
}
