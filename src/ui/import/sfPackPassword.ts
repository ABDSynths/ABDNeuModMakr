// ─────────────────────────────────────────────────────────
// Import handlers — contraseña de SoundFonts SFPack cifrados
// El vendor solo lanza dos errores estables ('password required' / 'wrong
// password'); aquí se pide la contraseña al usuario y se reintenta la tarea
// con ella, sin que el resto de formatos se vea afectado.
// ─────────────────────────────────────────────────────────

import {
  isSfPackPasswordRequired,
  isSfPackWrongPassword,
} from '../../core/import/sfpackPasswordGuards.ts';
import { getAppLocale } from '../../core/i18n.ts';
import {
  sfPackPasswordFailureMessage,
  type SfPackPasswordFailure,
} from '../../core/import/sfpackPasswordFailure.ts';
import { promptDialog, toast } from '../../ui/notify.ts';

/** Cada respuesta del usuario se prueba contra el vendor; tres como máximo. */
export const SF_PACK_PASSWORD_MAX_ATTEMPTS = 3;

export interface SfPackPasswordPrompt {
  /** Índice 0-based del prompt; el primero llega sin contraseña previa. */
  attempt: number;
  /** true cuando el vendor ya rechazó la contraseña anterior. */
  wrongPassword: boolean;
}

/** Puntos de entrada sustituibles para probar el flujo sin DOM. */
export interface SfPackPasswordDeps {
  ask: (prompt: SfPackPasswordPrompt) => Promise<string | null>;
  notifyCancelled: () => void;
  notifyExhausted: () => void;
}

export type { SfPackPasswordFailure } from '../../core/import/sfpackPasswordFailure.ts';

export type SfPackPasswordOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; reason: SfPackPasswordFailure };

function askPassword(wrongPassword: boolean, isEs: boolean): Promise<string | null> {
  const message = wrongPassword
    ? isEs
      ? 'Contraseña incorrecta. Inténtalo de nuevo.'
      : 'Incorrect password. Try again.'
    : isEs
      ? 'Este SoundFont .sfpack está cifrado. Escribe su contraseña para importarlo.'
      : 'This .sfpack SoundFont is encrypted. Enter its archive password to import it.';
  return promptDialog(message, '', {
    title: isEs ? 'SoundFont cifrado' : 'Encrypted SoundFont',
    confirmLabel: isEs ? 'Descifrar' : 'Unlock',
    cancelLabel: isEs ? 'Cancelar' : 'Cancel',
    placeholder: isEs ? 'Contraseña del archivo' : 'Archive password',
    inputType: 'password',
  });
}

/** Pregunta la contraseña sin descifrar: el preflight ya leyó el flag. */
export function askSfPackPassword(wrongPassword: boolean): Promise<string | null> {
  return askPassword(wrongPassword, getAppLocale() === 'es');
}

/**
 * Ejecuta `task` con la contraseña del archivo, pidiéndola solo cuando el
 * vendor avisa de que falta o no cuadra. Cualquier otro error se propaga.
 * `overrides` permite sustituir prompt y avisos; por defecto son los reales.
 */
export async function withSfPackPassword<T>(
  task: (password?: string) => Promise<T>,
  overrides: Partial<SfPackPasswordDeps> = {}
): Promise<SfPackPasswordOutcome<T>> {
  const isEs = getAppLocale() === 'es';
  const deps: SfPackPasswordDeps = {
    ask: (prompt) => askPassword(prompt.wrongPassword, isEs),
    notifyCancelled: () => toast(sfPackPasswordFailureMessage('cancelled', isEs), 'error'),
    notifyExhausted: () => toast(sfPackPasswordFailureMessage('attempts-exhausted', isEs), 'error'),
    ...overrides,
  };

  let password: string | undefined;
  let wrongPassword = false;
  let prompts = 0;
  for (;;) {
    try {
      return { ok: true, value: await task(password) };
    } catch (error) {
      // El vendor lanza 'required' solo sin contraseña y 'wrong' solo con una.
      if (!isSfPackPasswordRequired(error) && !isSfPackWrongPassword(error)) throw error;
      wrongPassword = isSfPackWrongPassword(error);
      if (prompts >= SF_PACK_PASSWORD_MAX_ATTEMPTS) {
        deps.notifyExhausted();
        return { ok: false, reason: 'attempts-exhausted' };
      }
      const entered = await deps.ask({ attempt: prompts, wrongPassword });
      prompts++;
      // Solo Cancelar (null) aborta; '' es un intento más que juzga el vendor.
      if (entered === null) {
        deps.notifyCancelled();
        return { ok: false, reason: 'cancelled' };
      }
      password = entered;
    }
  }
}
