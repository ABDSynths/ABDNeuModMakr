/**
 * Balance de llaves CSS ignorando comentarios y cadenas: `content: "{"` es
 * legitimo y no debe contar como bloque. Devuelve `null` si esta balanceado.
 *
 * No se reutiliza `sourceScan.stripComments`: ese escaner es de TS, trata `//`
 * como comentario (`url(http://...)`) y conserva el contenido de las cadenas,
 * de modo que un `{` citado contaria como bloque real.
 */
const NON_CODE_RE = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;

export function cssBraceError(css: string): string | null {
  let depth = 0;
  for (const ch of css.replace(NON_CODE_RE, ' ')) {
    if (ch === '{') depth += 1;
    else if (ch === '}' && (depth -= 1) < 0) return 'closes a block that was never opened';
  }
  return depth === 0 ? null : `has ${depth} unclosed block(s)`;
}
