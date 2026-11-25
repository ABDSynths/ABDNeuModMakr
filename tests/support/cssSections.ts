// ─────────────────────────────────────────────────────────
// CSS split — auditoría de placement compartida (Oleadas 2D/2E/2F/2Q)
//
// Cada contrato (`cssOrder*.ts`) fija la secuencia real de reglas de un
// directorio de parciales, parcial a parcial: mover una regla de sección o
// reordenarla falla en la suite de su oleada. Los pasos de `@keyframes` no son
// selectores y quedan fuera del recuento.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { read, walk } from './sourceScan.ts';

export interface CssSection {
  /** Nombre del parcial sin extensión, tal y como lo importa el orquestador. */
  readonly partial: string;
  /** Selectores de regla en el orden exacto del parcial. */
  readonly selectors: readonly string[];
}

/** Selectores de regla del CSS, en orden, sin comentarios ni at-rules. */
export function ruleSelectors(css: string): string[] {
  const out: string[] = [];
  let buf = '';
  const stack: string[] = [];
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 1;
      continue;
    }
    if (ch === '{') {
      const prelude = buf.replace(/\s+/g, ' ').trim();
      buf = '';
      if (prelude.startsWith('@')) {
        stack.push(prelude.startsWith('@keyframes') ? 'keyframes' : 'at');
        continue;
      }
      if (!stack.includes('keyframes') && prelude.length > 0) out.push(prelude);
      stack.push('rule');
      continue;
    }
    if (ch === '}') {
      stack.pop();
      buf = '';
      continue;
    }
    if (ch === ';') {
      buf = '';
      continue;
    }
    buf += ch;
  }
  return out;
}

/**
 * Verifica que cada parcial conserva su secuencia de reglas y que ninguna regla
 * vive en dos secciones distintas. Devuelve el total de reglas auditadas.
 */
export function assertSectionOrder(dir: string, order: readonly CssSection[]): number {
  const files = walk(dir, ['.css']).map((rel) => rel.slice(dir.length + 1).replace(/\.css$/, ''));
  assert.deepEqual(
    files,
    order.map((entry) => entry.partial),
    `${dir} partials do not match the placement contract`
  );
  const owner = new Map<string, string>();
  let rules = 0;
  for (const { partial, selectors } of order) {
    const actual = ruleSelectors(read(`${dir}/${partial}.css`));
    assert.deepEqual(actual, [...selectors], `${partial}: rules moved out of their section`);
    for (const selector of actual) {
      const previous = owner.get(selector);
      assert.ok(
        previous === undefined || previous === partial,
        `'${selector}' lives in both ${previous} and ${partial}`
      );
      owner.set(selector, partial);
    }
    rules += actual.length;
  }
  return rules;
}
