// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — .sfpack archive password resolution
// `--password` and `--password-file` feed the vendor's encrypted
// `.sfpack` branch; the vendor only reads the sixth argument.
// ─────────────────────────────────────────────────────────

import { existsSync, readFileSync } from 'node:fs';
import {
  isSfPackPasswordRequired,
  isSfPackWrongPassword,
} from '../../vendor/@abdsynths/shared/Code/SamplerFormats/sfpack/sfpackDecoder.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';

export type PasswordOptionValue = string | boolean | number;

export type PasswordResolution =
  | { ok: true; password?: string }
  | { ok: false; message: string; exitCode: number };

type TextOption = { ok: true; value?: string } | { ok: false; message: string };

function optionText(value: PasswordOptionValue | undefined, flag: string): TextOption {
  if (value === undefined) return { ok: true };
  if (typeof value === 'boolean') return { ok: false, message: `Missing value for ${flag}.` };
  const text = typeof value === 'number' ? String(value) : value;
  if (text.length === 0) return { ok: false, message: `${flag} must not be empty.` };
  return { ok: true, value: text };
}

/** Reads the flag pair once, before any decoding, so misuse fails clearly. */
export function resolveSfPackPassword(
  options: Record<string, PasswordOptionValue>
): PasswordResolution {
  const inline = optionText(options['password'], '--password');
  if (!inline.ok) return { ok: false, message: inline.message, exitCode: EXIT_CODES.INVALID_ARGUMENTS };

  const fromFile = optionText(options['password-file'], '--password-file');
  if (!fromFile.ok) return { ok: false, message: fromFile.message, exitCode: EXIT_CODES.INVALID_ARGUMENTS };

  if (inline.value !== undefined && fromFile.value !== undefined) {
    return {
      ok: false,
      message: 'Use either --password or --password-file, not both.',
      exitCode: EXIT_CODES.INVALID_ARGUMENTS,
    };
  }
  if (inline.value !== undefined) return { ok: true, password: inline.value };
  if (fromFile.value === undefined) return { ok: true };

  const path = fromFile.value;
  if (!existsSync(path)) {
    return { ok: false, message: `Password file not found: '${path}'.`, exitCode: EXIT_CODES.IO_ERROR };
  }

  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch (error) {
    return {
      ok: false,
      message: `Cannot read password file '${path}': ${(error as Error).message}`,
      exitCode: EXIT_CODES.IO_ERROR,
    };
  }

  // Editors append a line break; anything else (including spaces) is the password.
  const password = raw.replace(/[\r\n]+$/, '');
  if (password.length === 0) {
    return { ok: false, message: `Password file '${path}' is empty.`, exitCode: EXIT_CODES.INVALID_ARGUMENTS };
  }
  return { ok: true, password };
}

/** Maps the vendor's two stable errors to CLI messages; other errors pass through. */
export function describeSfPackPasswordError(
  file: string,
  error: unknown
): { message: string; exitCode: number } | undefined {
  if (isSfPackPasswordRequired(error)) {
    return {
      message: `'${file}' is an encrypted .sfpack: pass --password <text> or --password-file <path>.`,
      exitCode: EXIT_CODES.INVALID_ARGUMENTS,
    };
  }
  if (isSfPackWrongPassword(error)) {
    return {
      message: `Wrong password for '${file}': check --password or --password-file.`,
      exitCode: EXIT_CODES.VALIDATION_FAILED,
    };
  }
  return undefined;
}
