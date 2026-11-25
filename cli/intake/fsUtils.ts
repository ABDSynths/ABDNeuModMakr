// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Filesystem & Buffer Primitives
// ─────────────────────────────────────────────────────────

import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, normalize, resolve } from 'node:path';

export function toExactArrayBuffer(buf: Uint8Array | Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
  return ab;
}

export function readFileToExactBuffer(filePath: string): ArrayBuffer {
  const buf = readFileSync(filePath);
  return toExactArrayBuffer(buf);
}

export function ensureDirectory(dirPath: string): void {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
}

export function writeOutputFile(
  destPath: string,
  data: Uint8Array | ArrayBuffer | string
): void {
  ensureDirectory(dirname(destPath));
  if (typeof data === 'string') {
    writeFileSync(destPath, data, 'utf-8');
  } else if (data instanceof ArrayBuffer) {
    writeFileSync(destPath, Buffer.from(data));
  } else {
    writeFileSync(destPath, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  }
}

export function isSafeRelativePath(p: string): boolean {
  const norm = p.replace(/\\/g, '/');
  return (
    norm.length > 0 &&
    norm.length <= 512 &&
    !norm.startsWith('/') &&
    !/^[a-zA-Z]:[\\/]/.test(norm) &&
    !norm.split('/').includes('..') &&
    !norm.includes('\0')
  );
}

export function collectFilesRecursively(dirPath: string, extensions?: readonly string[]): string[] {
  const results: string[] = [];
  if (!existsSync(dirPath)) return results;

  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const ent of entries) {
      const full = join(current, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        if (!extensions || extensions.length === 0) {
          results.push(full);
        } else {
          const ext = extname(ent.name).toLowerCase();
          if (extensions.some((x) => x.toLowerCase() === ext)) {
            results.push(full);
          }
        }
      }
    }
  }

  return results.sort();
}

export function resolveInputFiles(inputArg: string): string[] {
  const abs = isAbsolute(inputArg) ? normalize(inputArg) : resolve(process.cwd(), inputArg);

  if (existsSync(abs)) {
    const stat = lstatSync(abs);
    if (stat.isDirectory()) {
      return collectFilesRecursively(abs);
    }
    return [abs];
  }

  // Basic glob fallback when input contains * or ?
  if (inputArg.includes('*') || inputArg.includes('?')) {
    const baseDir = abs.split(/[*?]/)[0];
    const parentDir = dirname(baseDir);
    if (existsSync(parentDir)) {
      const all = collectFilesRecursively(parentDir);
      const pattern = new RegExp(
        '^' +
          abs
            .replace(/\\/g, '/')
            .replace(/[.+^${}()|[\]]/g, '\\$&')
            .replace(/\*/g, '.*')
            .replace(/\?/g, '.') +
          '$',
        'i'
      );
      return all.filter((f) => pattern.test(f.replace(/\\/g, '/')));
    }
  }

  return [];
}
