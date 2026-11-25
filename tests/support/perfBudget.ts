/**
 * Presupuesto de reloj RELATIVO para las compuertas de seguridad.
 *
 * Un tope fijo por caso dependía del portátil y ni siquiera veía el pre-fix de
 * `.nki` (2,2 s bajo un tope de 3 s). Ahora cada caso se compara con una pasada
 * COMPLETA del mismo buffer medida en este mismo run — el trabajo exhaustivo
 * que la compuerta evita — y la única constante fija es el hang guard.
 *
 * Medido (2026-11-23) en pasadas completas: post-fix 0,13–1,9; los pre-fix de
 * la auditoría (26 s / 4,3 s / 2,2 s) equivalen aquí a ≈5900 / 260 / 170. Con 8
 * permitidas, ≥4× de holgura arriba y >20× de margen abajo.
 */

/** Hang guard único y amplio: cuelgue real, no lentitud de la máquina. */
export const HANG_GUARD_MS = 30_000;

/** Pasadas completas del mismo buffer que puede costar una compuerta. */
export const FULL_PASSES_ALLOWED = 8;

/** Mejor de `attempts` pasadas de calibración: un pico de GC no infla el presupuesto. */
export function bestSyncMs(run: () => void, attempts = 3): number {
  let best = Infinity;
  for (let i = 0; i < attempts; i++) {
    const started = performance.now();
    run();
    best = Math.min(best, performance.now() - started);
  }
  return best;
}

/** Presupuesto del caso: pasadas completas escaladas y recortadas por el hang guard. */
export function gateBudgetMs(fullPassMs: number): number {
  return Math.min(FULL_PASSES_ALLOWED * fullPassMs, HANG_GUARD_MS);
}

/**
 * Coste de la compuerta: mejor de hasta 3 intentos, y solo repite cuando el
 * primero no entra en presupuesto (un caso sano cuesta una sola pasada). Así
 * una pausa de GC no hunde el veredicto y un pre-fix sigue fallando.
 */
export async function gateMs(gate: () => unknown, budgetMs: number): Promise<number> {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const started = performance.now();
    try {
      await gate();
    } catch {
      // Rechazo esperado: aquí solo se mide su coste.
    }
    best = Math.min(best, performance.now() - started);
    if (best <= budgetMs) break;
  }
  return best;
}
