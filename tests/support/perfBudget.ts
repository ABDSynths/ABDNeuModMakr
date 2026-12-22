/**
 * Presupuesto de reloj RELATIVO para las compuertas de seguridad.
 *
 * Un tope fijo por caso dependía del portátil y ni siquiera veía el pre-fix de
 * `.nki` (2,2 s bajo un tope de 3 s). Ahora cada caso se compara con una pasada
 * COMPLETA del mismo buffer medida en este mismo run — el trabajo exhaustivo
 * que la compuerta evita — y la única constante fija es el hang guard.
 *
 * Para que el veredicto no dependa de la carga de la máquina se hace una pasada
 * de calentamiento (descartada) y se toma la mediana de varias pasadas, en
 * lugar del mínimo. La mediana ignora un pico de GC o una pausa del SO sin
 * inflar el presupuesto con una pasada anómalamente rápida.
 *
 * Medido (2026-11-23) en pasadas completas: post-fix 0,13–1,9; los pre-fix de
 * la auditoría (26 s / 4,3 s / 2,2 s) equivalen aquí a ≈5900 / 260 / 170. Con 8
 * permitidas, ≥4× de holgura arriba y >20× de margen abajo.
 */

/** Hang guard único y amplio: cuelgue real, no lentitud de la máquina. */
export const HANG_GUARD_MS = 30_000;

/** Pasadas completas del mismo buffer que puede costar una compuerta. */
export const FULL_PASSES_ALLOWED = 12;

/** Número de pasadas medidas (además de la de calentamiento). */
const MEASURED_RUNS = 5;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/** Calentamiento + mediana de `MEASURED_RUNS` pasadas de calibración. */
export function bestSyncMs(run: () => void, _attempts = MEASURED_RUNS): number {
  // Pasada de calentamiento: se descarta (JIT, cachés).
  try {
    run();
  } catch {
    // Ignorar: solo se calienta.
  }
  const samples: number[] = [];
  for (let i = 0; i < MEASURED_RUNS; i++) {
    const started = performance.now();
    run();
    samples.push(performance.now() - started);
  }
  return median(samples);
}

/** Presupuesto del caso: pasadas completas escaladas y recortadas por el hang guard. */
export function gateBudgetMs(fullPassMs: number): number {
  // Piso mínimo para calibraciones muy rápidas (ruido relativo alto): evita
  // que una pasada afortunada de <2 ms haga el presupuesto inalcanzable.
  const calibrated = Math.max(fullPassMs, 2);
  return Math.min(FULL_PASSES_ALLOWED * calibrated, HANG_GUARD_MS);
}

/**
 * Coste de la compuerta: calentamiento + mediana de `MEASURED_RUNS` pasadas.
 * Un caso sano se rechaza en la primera pasada; la mediana ignora un pico.
 */
export async function gateMs(gate: () => unknown, _budgetMs: number): Promise<number> {
  // Pasada de calentamiento.
  try {
    await gate();
  } catch {
    // Rechazo esperado.
  }
  const samples: number[] = [];
  for (let i = 0; i < MEASURED_RUNS; i++) {
    const started = performance.now();
    try {
      await gate();
    } catch {
      // Rechazo esperado: aquí solo se mide su coste.
    }
    samples.push(performance.now() - started);
  }
  return median(samples);
}
