// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack password failures (DOM-free)
// Un cancelar o un agotamiento de intentos aborta la importación; el texto
// vive aquí para que la UI lo muestre igual en el toast y en el banner.
// ─────────────────────────────────────────────────────────

export type SfPackPasswordFailure = 'cancelled' | 'attempts-exhausted';

export function sfPackPasswordFailureMessage(
  reason: SfPackPasswordFailure,
  isEs: boolean
): string {
  if (reason === 'cancelled') {
    return isEs
      ? 'Importación cancelada: el .sfpack necesita su contraseña.'
      : 'Import cancelled: the .sfpack archive needs its password.';
  }
  return isEs
    ? 'Demasiados intentos: no se pudo descifrar el .sfpack.'
    : 'Too many attempts: the .sfpack archive could not be unlocked.';
}
