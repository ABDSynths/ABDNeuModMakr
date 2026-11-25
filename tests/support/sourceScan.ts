import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface ImportRef {
  /** File that performs the import, repo-relative posix path. */
  file: string;
  /** Specifier normalized to a repo-relative posix path without extension. */
  target: string;
  names: string[];
}

export function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/** Lineas reales: el salto final no anade una linea vacia al recuento. */
export function lineCount(text: string): number {
  if (text.length === 0) return 0;
  const newlines = text.split('\n').length - 1;
  return text.endsWith('\n') ? newlines : newlines + 1;
}

/**
 * Rutas repo-relativas de `relDir` que acaban en alguna de `exts`, recursivo y
 * ordenado. Implementacion unica: ninguna suite redefine su propio `walk`.
 */
export function walk(relDir: string, exts: readonly string[] = ['.ts'], out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, relDir), { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__pycache__') continue;
    const rel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) walk(rel, exts, out);
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(rel);
  }
  return out.sort();
}

export function stripExt(spec: string): string {
  return spec.replace(/\.(ts|css)$/, '');
}

/**
 * Normalizes a specifier against its importer, so `../core/types`,
 * `../core/types.ts` and `./types` collapse to the same target.
 */
export function resolveFrom(file: string, spec: string): string {
  return stripExt(path.posix.normalize(`${path.posix.dirname(file)}/${spec}`));
}

/**
 * Los ejemplos de import/export dentro de comentarios no son contratos. Se
 * recorren strings y plantillas para que un `/*` dentro de un literal (p. ej.
 * `./conditioning/*`) no abra un comentario fantasma.
 */
export function stripComments(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      out += ch;
      i++;
      while (i < text.length) {
        out += text[i];
        if (text[i].charCodeAt(0) === 92) {
          i++;
          if (i < text.length) out += text[i];
          i++;
          continue;
        }
        if (text[i] === ch) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Module paths relative to `relDir`, without extension, recursive, sorted. */
export function listModules(relDir: string, ext: string, base = relDir, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, relDir), { withFileTypes: true })) {
    const rel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) listModules(rel, ext, base, out);
    else if (entry.name.endsWith(ext)) out.push(stripExt(rel.slice(base.length + 1)));
  }
  return out.sort();
}

export function listSources(relDir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, relDir), { withFileTypes: true })) {
    const rel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) listSources(rel, out);
    else if (entry.name.endsWith('.ts')) out.push(rel);
  }
  return out;
}

export function cleanName(raw: string): string {
  return raw.replace(/^\s*type\s+/, '').replace(/\s+as\s+.*$/, '').trim();
}

/** Todas las importaciones con nombres de `src/` y `tests/`, ya normalizadas. */
export function scanImports(): ImportRef[] {
  const refs: ImportRef[] = [];
  // `.selfcheck` holds generated fixtures that are created and removed by
  // guard suites; scanning them makes consumer checks depend on fixture timing.
  const testSources = listSources('tests').filter((rel) => !rel.includes('/.selfcheck/'));
  for (const rel of [...listSources('src'), ...testSources]) {
    for (const m of stripComments(read(rel)).matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g)) {
      if (!m[2].startsWith('.')) continue;
      const names = m[1]
        .split(',')
        .map(cleanName)
        .filter((name) => name.length > 0);
      refs.push({ file: rel, target: resolveFrom(rel, m[2]), names });
    }
  }
  return refs;
}
