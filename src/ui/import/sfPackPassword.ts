// ─────────────────────────────────────────────────────────
// Import handlers — contraseña de SoundFonts SFPack cifrados
// El vendor solo lanza dos errores estables ('password required' / 'wrong
// password'); aquí se pide la contraseña al usuario y se reintenta la tarea
// con ella, sin que el resto de formatos se vea afectado.
// ─────────────────────────────────────────────────────────

import {
  isSfPackPasswordRequired,
  isSfPackWrongPassword,
} from '@abdsynths/shared/formats/sampler/rawSamplerParsers.ts';
import { getAppLocale } from '../../core/i18n.ts';
import { promptDialog, toast } from '../../ui/notify.ts';

export type SfPackPasswordOutcome<T> = { ok: true; value: T } | { ok: false };

/** Intentos totales: el primero sin contraseña, luego una por cada respuesta. */
const MAX_ATTEMPTS = 3;

function askPassword(attempt: number): Promise<string | null> {
  const isEs = getAppLocale() === 'es';
  const message =
    attempt === 0
      ? isEs
        ? 'Este SoundFont .sfpack está cifrado. Escribe su contraseña para importarlo.'
        : 'This .sfpack SoundFont is encrypted. Enter its archive password to import it.'
      : isEs
        ? 'Contraseña incorrecta. Inténtalo de nuevo.'
        : 'Incorrect password. Try again.';
  return promptDialog(message, '', {
    title: isEs ? 'SoundFont cifrado' : 'Encrypted SoundFont',
    confirmLabel: isEs ? 'Descifrar' : 'Unlock',
    cancelLabel: isEs ? 'Cancelar' : 'Cancel',
    placeholder: isEs ? 'Contraseña del archivo' : 'Archive password',
    inputType: 'password',
  });
}

/**
 * Ejecuta `task` con la contraseña del archivo, pidiéndola solo cuando el
 * vendor avisa de que falta o no cuadra. Cualquier otro error se propaga.
 */
export async function withSfPackPassword<T>(
  task: (password?: string) => Promise<T>
): Promise<SfPackPasswordOutcome<T>> {
  const isEs = getAppLocale() === 'es';
  let password: string | undefined;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      return { ok: true, value: await task(password) };
    } catch (error) {
      const missing = password === undefined && isSfPackPasswordRequired(error);
      const wrong = password !== undefined && isSfPackWrongPassword(error);
      if (!missing && !wrong) throw error;
      const entered = await askPassword(attempt);
      if (entered === null || entered === '') {
        toast(
          isEs
            ? 'Importación cancelada: el .sfpack necesita su contraseña.'
            : 'Import cancelled: the .sfpack archive needs its password.',
          'error'
        );
        return { ok: false };
      }
      password = entered;
    }
  }
  toast(
    isEs
      ? 'Demasiados intentos: no se pudo descifrar el .sfpack.'
      : 'Too many attempts: the .sfpack archive could not be unlocked.',
    'error'
  );
  return { ok: false };
}
