import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  cleanName,
  listModules,
  listSources,
  read,
  resolveFrom,
  stripComments,
  stripExt,
  type ImportRef,
  scanImports,
} from './sourceScan.ts';

export type { ImportRef };
export { scanImports };

export interface BarrelSpec {
  /** Barrel/orchestrator file, repo-relative posix path. */
  barrel: string;
  /** Directory holding the split modules, repo-relative posix path. */
  dir: string;
  /** `.ts` (default) or `.css` partials. */
  ext?: '.ts' | '.css';
  /** Modules del directorio que no se re-exportan, con su motivo implicito. */
  private?: readonly string[];
  /** Re-exports que apuntan fuera de `dir`, relativos al barrel. */
  external?: readonly string[];
}

/** `export [async] function|const|class|enum|type|interface Name` (con modificadores). */
const DECL_RE =
  /^export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:type|interface|const|function|class|enum|let|var)\s+([A-Za-z0-9_]+)/gm;

function reExportSpecs(text: string): string[] {
  return [...text.matchAll(/export\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s+'([^']+)'/g)].map((m) => m[1]);
}

function cssImportSpecs(text: string): string[] {
  return [...text.matchAll(/@import\s+'([^']+)'/g)].map((m) => m[1]);
}

/** Nombres declarados o re-exportados por un modulo. */
function moduleDeclarations(rel: string): string[] {
  const text = stripComments(read(rel));
  const names: string[] = [];
  for (const m of text.matchAll(DECL_RE)) names.push(m[1]);
  for (const m of text.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const raw of m[1].split(',')) {
      const name = cleanName(raw);
      if (name) names.push(name);
    }
  }
  return names;
}

/** Nombres que el barrel expone al exterior. */
export function barrelExports(rel: string): Set<string> {
  const text = stripComments(read(rel));
  const names = new Set<string>();
  for (const m of text.matchAll(/export\s+\*\s+from\s+'([^']+)'/g)) {
    if (!m[1].startsWith('.')) continue;
    for (const name of moduleDeclarations(`${resolveFrom(rel, m[1])}.ts`)) names.add(name);
  }
  for (const m of text.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}\s+from/g)) {
    for (const raw of m[1].split(',')) {
      const name = cleanName(raw);
      if (name) names.add(name);
    }
  }
  for (const m of text.matchAll(DECL_RE)) names.add(m[1]);
  return names;
}

/**
 * Invariante de barrel: exactamente una linea de re-export por modulo del
 * directorio, sin duplicados ni destinos inexistentes. Todo modulo no
 * re-exportado debe estar declarado en `private`, de modo que un modulo nuevo
 * no puede quedar fuera del barrel sin que la suite lo note.
 */
export function assertBarrelCoverage(spec: BarrelSpec): { modules: number; reExported: number } {
  const ext = spec.ext ?? '.ts';
  const text = stripComments(read(spec.barrel));
  const specs = ext === '.css' ? cssImportSpecs(text) : reExportSpecs(text);
  const privateModules = spec.private ?? [];
  const external = (spec.external ?? []).map((rel) => resolveFrom(spec.barrel, rel));
  const covered = new Map<string, number>();

  for (const raw of specs) {
    if (!raw.startsWith('.')) continue; // package re-export: not a module of this directory
    const resolved = resolveFrom(spec.barrel, raw);
    if (external.includes(resolved)) {
      assert.ok(fs.existsSync(path.join(ROOT, `${resolved}${ext}`)), `${spec.barrel}: dangling external re-export ${raw}`);
      continue;
    }
    assert.ok(
      resolved.startsWith(`${spec.dir}/`),
      `${spec.barrel}: re-export ${raw} escapes ${spec.dir} (declare it in external)`,
    );
    const mod = resolved.slice(spec.dir.length + 1);
    covered.set(mod, (covered.get(mod) ?? 0) + 1);
  }

  const modules = listModules(spec.dir, ext);
  for (const [mod, count] of covered) {
    assert.ok(modules.includes(mod), `${spec.barrel}: re-exports unknown module '${mod}'`);
    assert.equal(count, 1, `${spec.barrel}: module '${mod}' is re-exported ${count} times (exactly one line per module)`);
    assert.ok(fs.existsSync(path.join(ROOT, `${spec.dir}/${mod}${ext}`)), `${spec.barrel}: '${mod}' does not exist`);
  }
  for (const mod of privateModules) {
    assert.ok(modules.includes(mod), `${spec.barrel}: private '${mod}' does not exist in ${spec.dir}`);
    assert.equal(covered.has(mod), false, `${spec.barrel}: '${mod}' is both re-exported and declared private`);
  }

  const unaccounted = modules.filter((mod) => !covered.has(mod) && !privateModules.includes(mod));
  assert.deepEqual(unaccounted, [], `${spec.barrel}: modules neither re-exported nor declared private: ${unaccounted.join(', ')}`);
  return { modules: modules.length, reExported: covered.size };
}

/** Todo simbolo que un consumidor importa del barrel debe seguir exportado. */
export function assertConsumersDeclared(spec: BarrelSpec, refs: ImportRef[] = scanImports()): number {
  const declared = barrelExports(spec.barrel);
  const target = stripExt(spec.barrel);
  const imported = new Set<string>();
  for (const ref of refs) {
    if (ref.target !== target || ref.file === spec.barrel) continue;
    for (const name of ref.names) imported.add(name);
  }
  const missing = [...imported].filter((name) => !declared.has(name)).sort();
  assert.deepEqual(missing, [], `${spec.barrel}: consumers import undeclared symbols: ${missing.join(', ')}`);
  return imported.size;
}

/**
 * Un fichero con dos o mas modulos re-exportados desde un mismo directorio es
 * un barrel de facto: debe estar registrado (o ser un indice de paquete
 * declarado como agregador).
 */
export function findUnregisteredBarrels(registered: ReadonlySet<string>, aggregators: ReadonlySet<string>): string[] {
  const found: string[] = [];
  for (const rel of listSources('src')) {
    if (registered.has(rel) || aggregators.has(rel)) continue;
    const specs = reExportSpecs(stripComments(read(rel))).filter((spec) => spec.startsWith('.'));
    if (specs.length < 2) continue;
    const byDir = new Map<string, Set<string>>();
    for (const spec of specs) {
      const resolved = resolveFrom(rel, spec);
      const dir = path.posix.dirname(resolved);
      if (!fs.existsSync(path.join(ROOT, dir))) continue;
      const mods = byDir.get(dir) ?? new Set<string>();
      mods.add(path.posix.basename(resolved));
      byDir.set(dir, mods);
    }
    const barrels = [...byDir.entries()].filter(([, mods]) => mods.size >= 2);
    if (barrels.length > 0) found.push(`${rel} -> ${barrels.map(([dir]) => dir).join(', ')}`);
  }
  return found;
}
