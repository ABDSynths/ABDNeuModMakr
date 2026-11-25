// Compuertas de seguridad: se afirman por razon estable, nunca por reloj.
import { assert } from './kit.ts';

function reasonOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * El prefijo identifica la compuerta concreta y solo lo emite ella, asi que un
 * error del parser caro no lo satisface. Ademas su stack no puede contener
 * frames del paquete vendorizado: eso prueba que el parser no llego a correr.
 * `detail` fija el resto del codigo de error (fichero, tope, etiqueta) sin
 * depender de ningun reloj.
 */
function assertGateReason(err: unknown, reason: string, label: string, detail?: string): void {
  const message = reasonOf(err);
  assert.ok(message.startsWith(reason), `${label}: expected gate "${reason}", got "${message}"`);
  if (detail !== undefined) {
    assert.ok(message.includes(detail), `${label}: expected detail "${detail}", got "${message}"`);
  }
  const stack = err instanceof Error ? (err.stack ?? '') : '';
  assert.equal(/vendor[\\/]@abdsynths/.test(stack), false, `${label}: vendor parser was reached`);
}

export async function assertGateRejects(
  promise: Promise<unknown>,
  reason: string,
  label: string,
  detail?: string
): Promise<void> {
  try {
    await promise;
  } catch (err) {
    assertGateReason(err, reason, label, detail);
    return;
  }
  assert.fail(`${label}: expected rejection "${reason}"`);
}

export function assertGateThrows(run: () => unknown, reason: string, label: string): void {
  try {
    run();
  } catch (err) {
    assertGateReason(err, reason, label);
    return;
  }
  assert.fail(`${label}: expected throw "${reason}"`);
}
