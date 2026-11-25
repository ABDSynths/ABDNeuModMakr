import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertBarrelCoverage } from './support/barrels.ts';
import { cssBraceError } from './support/cssBraces.ts';
import { findLiteralColors } from './support/cssColors.ts';
import { assertCssPartial } from './support/cssGuard.ts';
import { ROOT, lineCount, read, walk } from './support/sourceScan.ts';

console.log('=== P2.4 Guard Self-Check Suite (controles negativos) ===');

// 1. Llaves: un parcial truncado o un cierre huerfano no pueden pasar.
assert.equal(cssBraceError('.a {\n  color: var(--x);\n'), 'has 1 unclosed block(s)');
assert.equal(cssBraceError('@media (max-width: 1px) {\n  .a { }\n'), 'has 1 unclosed block(s)');
assert.equal(cssBraceError('.a { }\n}\n'), 'closes a block that was never opened');
assert.equal(cssBraceError('.a { content: "{"; }\n'), null);
assert.equal(cssBraceError('.a { /* } */ }\n'), null);
console.log('  [OK] 1. Brace guard flags truncation and orphan closers, ignores strings/comments');

// 2. Colores: la matriz de `p2_modular_oleada2f` (fixture multi-regla con hex,
//    rgb/hsl/hwb/lab/lch/oklab/oklch/color(), nombres y sus cuatro falsos
//    positivos) ya fija cazar y perdonar; aquí solo los bordes que no cubre:
//    un nombre de color dentro de un token, funciones con `var()` de primer
//    componente y el color relativo, todos con recuento cero.
const SPARED = [
  '.a { color: var(--color-white); }',
  '.a { color: rgb(var(--channel)); }',
  '.a { color: hsl(var(--hue) 50% 40%); }',
  '.a { color: color(from var(--c) srgb r g b); }',
] as const;
for (const css of SPARED) assert.deepEqual(findLiteralColors(css), [], css);
assert.equal(SPARED.length, 4, 'los cuatro bordes propios deben medirse');
console.log('  [OK] 2. Color guard spares named tokens, var-first functions and relative colors');

// 3. assertCssPartial rechaza las cuatro infracciones del contrato de parcial.
assert.throws(() => assertCssPartial('probe.css', '.a {\n'), /unclosed block/);
assert.throws(() => assertCssPartial('probe.css', '.a { color: #fff; }\n'), /theme tokens/);
assert.throws(() => assertCssPartial('probe.css', "@import './other.css';\n.a { }\n"), /must not import/);
assert.throws(() => assertCssPartial('probe.css', `${'.a { }\n'.repeat(200)}`), /exceeds 199 lines/);
assert.equal(assertCssPartial('probe.css', '.a { color: var(--x); }\n'), 1);
console.log('  [OK] 3. assertCssPartial rejects unclosed, literal colors, @import and 200+ lines');

// 4. Barrel: un modulo del directorio ni re-exportado ni declarado `private` falla.
//    Cada caso reescribe el mismo barrel y el directorio solo contiene ficheros
//    que el caso declara, asi que falla por lo que mide y no por restos de casos
//    anteriores (el orden interno de las comprobaciones no importa).
const BARREL_DIR = 'tests/.selfcheck/guard-barrels';
const PARTS = `${BARREL_DIR}/parts`;
const BARREL = { barrel: `${BARREL_DIR}/barrel.ts`, dir: PARTS };
const writeBarrel = (body: string): void => fs.writeFileSync(path.join(ROOT, BARREL_DIR, 'barrel.ts'), body);
const ORPHAN = path.join(ROOT, PARTS, 'orphan.ts');
fs.mkdirSync(path.join(ROOT, PARTS), { recursive: true });
fs.writeFileSync(path.join(ROOT, PARTS, 'used.ts'), 'export const USED = 1;\n');
try {
  writeBarrel("export * from './parts/used.ts';\n");
  fs.writeFileSync(ORPHAN, 'export const ORPHAN = 1;\n');
  assert.throws(() => assertBarrelCoverage(BARREL), /neither re-exported nor declared private: orphan/);
  fs.rmSync(ORPHAN);
  assert.deepEqual(assertBarrelCoverage(BARREL), { modules: 1, reExported: 1 });

  // Destino inexistente, doble linea, fuga del directorio y modulo fantasma
  // declarado `private`. Los dos primeros siguen re-exportando `used.ts` para
  // que la unica infraccion posible sea la que cada caso mide.
  writeBarrel("export * from './parts/used.ts';\nexport * from './parts/ghost.ts';\n");
  assert.throws(() => assertBarrelCoverage(BARREL), /re-exports unknown module 'ghost'/);
  writeBarrel("export * from './parts/used.ts';\nexport { USED } from './parts/used.ts';\n");
  assert.throws(() => assertBarrelCoverage(BARREL), /re-exported 2 times/);
  writeBarrel("export * from './used.ts';\n");
  assert.throws(() => assertBarrelCoverage(BARREL), /escapes tests\/\.selfcheck\/guard-barrels\/parts/);
  writeBarrel("export * from './parts/used.ts';\n");
  assert.throws(() => assertBarrelCoverage({ ...BARREL, private: ['ghost'] }), /private 'ghost' does not exist/);
} finally {
  fs.rmSync(path.join(ROOT, BARREL_DIR), { recursive: true, force: true });
}
console.log('  [OK] 4. Barrel guard rejects orphans, unknown/duplicate/escaping re-exports and ghost privates');

// 5. Hojas reales: equilibradas, y el corte que se lleva el ultimo cierre no pasa.
const styleFiles: string[] = [];
const walkStyles = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkStyles(full);
    else if (entry.name.endsWith('.css')) styleFiles.push(full);
  }
};
walkStyles(path.join(ROOT, 'src', 'styles'));
let cutChecked = 0;
for (const file of styleFiles) {
  const css = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  assert.equal(cssBraceError(css), null, `${rel} must be balanced`);
  const lastClose = css.lastIndexOf('}');
  if (lastClose === -1) continue;
  cutChecked += 1;
  assert.ok(cssBraceError(css.slice(0, lastClose)) !== null, `${rel}: a truncated cut must be detected`);
}
assert.ok(styleFiles.length >= 50 && cutChecked >= 45, `stylesheet sweep shrank (${styleFiles.length} files, ${cutChecked} with rules)`);
console.log(`  [OK] 5. ${styleFiles.length} real stylesheets balanced; ${cutChecked} truncated cuts detected`);

// 6. Frontera de 200 lineas: el salto final no cuenta como linea, ni para aprobar
//    ni para suspender. Es la metrica que comparten 2E, 2F y el size guard.
assert.equal(lineCount(''), 0);
assert.equal(lineCount('uno'), 1);
assert.equal(lineCount('uno\n'), 1);
assert.equal(lineCount('uno\ndos\n'), 2);
assert.equal(lineCount('uno\r\ndos\r\n'), 2);
const BORDER = 'tests/.selfcheck/guard-lines/border.lines';
const borderPath = path.join(ROOT, BORDER);
fs.mkdirSync(path.dirname(borderPath), { recursive: true });
try {
  const head = Array.from({ length: 199 }, (_, i) => `// linea ${i + 1}`).join('\n');
  fs.writeFileSync(borderPath, `${head}\n`);
  assert.equal(lineCount(read(BORDER)), 199, '199 lines plus a final newline are 199 lines');
  assert.ok(lineCount(read(BORDER)) < 200, 'a 199-line module with a final newline must pass < 200');
  fs.writeFileSync(borderPath, `${head}\n// linea 200\n`);
  assert.equal(lineCount(read(BORDER)), 200, 'a 200th line is counted once, not twice');
  assert.equal(lineCount(read(BORDER)) < 200, false, 'a 200-line module must fail < 200');
} finally {
  fs.rmSync(path.dirname(borderPath), { recursive: true, force: true });
}
console.log('  [OK] 6. lineCount border: 199 lines + final newline pass < 200, 200 lines fail');

// 7. Nadie reimplementa los guardas CSS: la logica vive solo en `tests/support/`.
const redefined = walk('tests')
  .filter((rel) => !rel.startsWith('tests/support/'))
  .filter((rel) => !rel.includes('/.selfcheck/'))
  .filter((rel) => /\bfunction\s+(cssBraceError|findLiteralColors|assertCssPartial)\b/.test(read(rel)));
assert.deepEqual(redefined, [], `CSS guard logic duplicated outside tests/support: ${redefined.join(', ')}`);
console.log('  [OK] 7. no suite defines its own cssBraceError/findLiteralColors/assertCssPartial');

console.log('=== ALL P2.4 GUARD SELF-CHECK CHECKS PASSED ===');
