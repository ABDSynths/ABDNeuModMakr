import assert from 'node:assert/strict';
import { cssBraceError } from './cssBraces.ts';
import { findLiteralColors } from './cssColors.ts';
import { lineCount, read } from './sourceScan.ts';

/** Techo de lineas de un parcial: el techo es estricto, 199 es el maximo. */
const MAX_PARTIAL_LINES = 200;

interface CssGuardOptions {
  /** Solo el orquestador de una oleada puede importar sus parciales. */
  allowImports?: boolean;
}

/**
 * Contrato de un parcial CSS: menos de 200 lineas, llaves equilibradas, cero
 * colores literales y cero `@import` (el orden de la cascada lo fija el
 * orquestador). Devuelve el numero de lineas para que el llamante acumule
 * totales sin volver a leer el fichero.
 */
export function assertCssPartial(rel: string, css: string = read(rel), options: CssGuardOptions = {}): number {
  const lines = lineCount(css);
  assert.ok(lines < MAX_PARTIAL_LINES, `${rel} exceeds ${MAX_PARTIAL_LINES - 1} lines (${lines})`);

  const braceError = cssBraceError(css);
  assert.equal(braceError, null, `${rel} ${braceError}`);

  const literals = findLiteralColors(css);
  assert.deepEqual(literals, [], `${rel} must use theme tokens, found: ${literals.join(', ')}`);

  if (!options.allowImports) {
    assert.equal(/@import/.test(css), false, `${rel} must not import other partials`);
  }
  return lines;
}
