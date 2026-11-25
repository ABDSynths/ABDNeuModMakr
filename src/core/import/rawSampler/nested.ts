/**
 * S6.7k — contenedores que el vendor recurre INTERNAMENTE al listar
 * (`listZipSamplerPrograms`: `/\.(zip|xpn|iso|img|dsk|bin|hda|out|efe|ede|gkh|e4b|esi)$/`
 * en la rama ZIP y la misma familia en la rama ISO-9660). El barrido de la
 * ola 11 solo recorría `.zip`/`.xpn`: un ZIP exterior con un `inner.bin`
 * (un ZIP renombrado) o un `.iso` con un `.zip` dentro esquivaba TODAS las
 * compuertas — el vendor extraía y parseaba el interior sin topes
 * (red-team 2026-11-06, ola 17: 23 KB → 500k layers, 24→145 MB heap).
 * La lista replica EXACTAMENTE la regex del vendor: ni una más (un falso
 * positivo tiraría imports legítimos), ni una menos (un hueco es bypass).
 */
export const NESTED_CONTAINER_EXTENSIONS = [
  '.zip', '.xpn', '.iso', '.img', '.dsk', '.bin', '.hda', '.out',
  '.efe', '.ede', '.gkh', '.e4b', '.esi',
];
export const MAX_NESTED_ZIP_DEPTH = 3;

/** Magia ZIP (`PK\x03\x04`, igual que el `isZipHeader` privado del vendor). */
export function isZipMagicBytes(data: Uint8Array): boolean {
  return (
    data.byteLength >= 4 &&
    data[0] === 0x50 &&
    data[1] === 0x4b &&
    data[2] === 0x03 &&
    data[3] === 0x04
  );
}

export function isGzipMagicBytes(data: Uint8Array): boolean {
  return data.byteLength >= 2 && data[0] === 0x1f && data[1] === 0x8b;
}

/** Magia ISO-9660 (`CD001` en 0x8001, igual que `extractIso9660Entries`). */
export function isIsoMagicBytes(data: Uint8Array): boolean {
  return (
    data.byteLength >= 0x8006 &&
    data[0x8001] === 0x43 &&
    data[0x8002] === 0x44 &&
    data[0x8003] === 0x30 &&
    data[0x8004] === 0x30 &&
    data[0x8005] === 0x31
  );
}

/**
 * Contenedor que el vendor abre por dentro (S6.7k): su lista de extensiones
 * o la magia real, porque el despacho no puede fiarse del nombre.
 */
export function isNestedContainer(name: string, bytes: Uint8Array): boolean {
  const lower = name.toLowerCase();
  return (
    NESTED_CONTAINER_EXTENSIONS.some((e) => lower.endsWith(e)) ||
    isZipMagicBytes(bytes) ||
    isIsoMagicBytes(bytes)
  );
}

/**
 * Prefijos de TODOS los errores propios de compuerta: al barrer un
 * contenedor ilegible se ignora (paridad con el vendor, que lo envuelve en
 * `try/catch`), pero un error de compuerta sobre contenido RECONOCIDO debe
 * propagarse siempre — si no, el `catch` lo convertiría en fail-open.
 */
export function isGateError(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e);
  return (
    m.startsWith('Sampler archive nested too deep') ||
    m.startsWith('Sampler preset inflates too large') ||
    m.startsWith('Sampler definition too large') ||
    m.startsWith('Sampler preset declares too many region tags') ||
    m.startsWith('ZIP too many entries') ||
    m.startsWith('ZIP entry too large') ||
    m.startsWith('ZIP entry inflates too large') ||
    m.startsWith('ZIP entry out of bounds') ||
    m.startsWith('ZIP inflate unavailable') ||
    m.startsWith('ZIP total too large') ||
    m.startsWith('ZIP entry with indeterminate size')
  );
}

/** Presupuesto de bytes REALES extraídos durante un barrido (S6.7l): aunque
 * cada entrada muera en su tope individual, miles de entradas honestas
 * sumarían GBs transitorios — réplica del tope S6.1 pero sobre lo medido. */
export interface SweepBudget {
  actualTotal: number;
}
