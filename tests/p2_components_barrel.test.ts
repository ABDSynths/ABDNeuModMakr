// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Node-test barrel guard
//
// El barril `@abdsynths/shared/components` arrastra los paneles de SynthEngines,
// que importan CSS (Mcs48 y compañía). Node no sabe cargar CSS, así que cualquier
// módulo *ejecutado* por un test que use el barril rompe la suite entera sin
// que el import culpable no sea obvio. Este guard recorre la clausura de imports
// de valor desde `tests/**/*.test.ts` y falla si alguno toca el barril.
//
// Los imports con `type` se ignoran: no existen en runtime.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read, stripComments, walk } from './support/sourceScan.ts';

/** Barril prohibido y su alias explícito de índice. */
const BARREL = '@abdsynths/shared/components';
const BARRELS = new Set([BARREL, `${BARREL}/index.js`]);

/** `import`/`export` estáticos con `from`, capturando si son solo de tipo. */
const STATIC_RE = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?[^;'"]*?from\s+'([^']+)'/g;
/** Imports por efecto secundario: `import 'x'`. */
const BARE_RE = /(?:^|\n)\s*import\s+'([^']+)'/g;
/** Imports dinámicos. */
const DYNAMIC_RE = /import\s*\(\s*'([^']+)'\s*\)/g;

function resolveLocal(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.normalize(`${path.posix.dirname(from)}/${spec}`);
  for (const rel of [base, `${base}.ts`, `${base}.js`, `${base}/index.ts`]) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return rel;
  }
  return null;
}

/** Specifiers de valor de un módulo (sin los `import type`). */
function valueSpecifiers(text: string): string[] {
  const clean = stripComments(text);
  const specs: string[] = [];
  for (const m of clean.matchAll(STATIC_RE)) if (!m[1]) specs.push(m[2]);
  for (const m of clean.matchAll(BARE_RE)) specs.push(m[1]);
  for (const m of clean.matchAll(DYNAMIC_RE)) specs.push(m[1]);
  return specs;
}

const roots = walk('tests', ['.test.ts']);
assert.ok(roots.length > 0, 'no test suites found');

const seen = new Set(roots);
const queue = [...roots];
const violations: string[] = [];

while (queue.length > 0) {
  const file = queue.shift()!;
  for (const spec of valueSpecifiers(read(file))) {
    if (BARRELS.has(spec)) {
      violations.push(`${file} -> ${spec}`);
      continue;
    }
    const local = resolveLocal(file, spec);
    if (local && !seen.has(local)) {
      seen.add(local);
      queue.push(local);
    }
  }
}

assert.deepEqual(
  [...new Set(violations)].sort(),
  [],
  `modules executed by Node tests must not import the ${BARREL} barrel (it loads SynthEngines CSS).\n` +
    `Import the concrete module instead, e.g. '@abdsynths/shared/components/Controls/Knob.js' or ` +
    `'@abdsynths/shared/components/spectrumPlotter.js':\n` +
    violations.join('\n')
);

console.log('=== Node test barrel guard ===');
console.log(`  [OK] ${seen.size} modules reachable from ${roots.length} suites: zero value imports of ${BARREL}`);
console.log('=== ALL BARREL GUARD CHECKS PASSED ===');
