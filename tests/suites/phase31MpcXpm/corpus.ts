// ── Phase 31 suite / corpus — recorrido perezoso del corpus MPC real ──

import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const CORPUS = 'D:/desarrollos/ABDSynths/_RESOURCES/samplers/akai mpc';

function findFiles(dir: string, ext: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) findFiles(p, ext, out);
    else if (n.toLowerCase().endsWith(ext)) out.push(p);
  }
  return out;
}

const cache = new Map<string, string[]>();

/** Ficheros del corpus con esa extensión; el barrido se hace una sola vez por extensión. */
export function corpusFiles(ext: string): string[] {
  const hit = cache.get(ext);
  if (hit) return hit;
  const files = findFiles(CORPUS, ext);
  cache.set(ext, files);
  return files;
}
