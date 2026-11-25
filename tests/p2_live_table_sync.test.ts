// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Tabla viva del backlog `>= 500` L (guard de docs)
//
// `handoff.md` es la única fuente de verdad del backlog `>= 500` L: su tabla y
// su "Techo vigente" describen qué ficheros de `src/` llegan al umbral. Esta
// suite los contrasta con lo medido con el mismo `lineCount` de los guards, de
// modo que una cifra vieja falla aquí en vez de hacer que alguien pida trabajo
// ya hecho. Solo lee: ni reescribe la tabla ni decide qué partir.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { lineCount, read, walk } from './support/sourceScan.ts';

const DOC = 'handoff.md';
const MARKER = 'Tabla viva del backlog';
const PLACEHOLDER = 'backlog vacío';

interface Row {
  readonly file: string;
  readonly lines: number;
}

const docLines = read(DOC).split('\n');

// 1. Bloque de la tabla: la viñeta con el techo y la tabla markdown que le sigue.
const markerAt = docLines.findIndex((line) => line.includes(MARKER));
assert.ok(markerAt >= 0, `${DOC} must keep the live backlog bullet ("${MARKER}")`);

const headerAt = docLines.findIndex((line, index) => index > markerAt && /^\|\s*#\s*\|/.test(line));
assert.ok(
  headerAt > markerAt,
  `${DOC} live backlog bullet must be followed by the "| # | Fichero | L | Próxima oleada |" table`
);

const rawRows: string[] = [];
for (let index = headerAt + 2; index < docLines.length; index++) {
  const line = docLines[index].trim();
  if (!line.startsWith('|')) break;
  rawRows.push(line);
}
assert.ok(rawRows.length > 0, `${DOC} live table needs at least the empty-backlog placeholder row`);

const cellsOf = (row: string): string[] => row.split('|').slice(1, -1).map((cell) => cell.trim());

let placeholders = 0;
const declared: Row[] = [];
for (const row of rawRows) {
  const cells = cellsOf(row);
  assert.equal(cells.length, 4, `${DOC} live table row must keep 4 columns (# | Fichero | L | oleada): ${row}`);
  const [, fileCell, linesCell] = cells;
  const declaredLines = Number(linesCell);
  assert.ok(Number.isInteger(declaredLines), `${DOC} live table row has a non-numeric line count: ${row}`);
  if (fileCell.includes(PLACEHOLDER)) {
    placeholders++;
    continue;
  }
  const plain = fileCell.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  const pathMatch = /([A-Za-z0-9_./-]+\.(?:ts|css))/.exec(plain);
  assert.ok(pathMatch, `${DOC} live table row without a .ts/.css path: ${row}`);
  declared.push({ file: pathMatch[1].replace(/^\.?\//, '').replace(/^src\//, ''), lines: declaredLines });
}

// 2. Recuento real de `src/` (mismo `lineCount` que usan 2E/2J/2L–2Y).
const measured: Row[] = walk('src', ['.ts', '.css'])
  .map((rel) => ({ file: rel.replace(/^src\//, ''), lines: lineCount(read(rel)) }))
  .filter((entry) => entry.lines >= 500)
  .sort((a, b) => a.file.localeCompare(b.file));

// 3. Tabla y techo describen exactamente ese recuento.
const describe = (rows: readonly Row[]): string =>
  rows.length === 0 ? '(vacío)' : rows.map((row) => `${row.file} ${row.lines} L`).join(', ');
const sortedDeclared = [...declared].sort((a, b) => a.file.localeCompare(b.file));

assert.deepEqual(
  sortedDeclared,
  measured,
  `${DOC}: la tabla viva no coincide con lo medido en src/ — tabla: ${describe(sortedDeclared)}; medido: ${describe(measured)}. ` +
    'Actualiza la tabla en el mismo cambio que cruza (o abandona) el umbral de 500 L'
);
assert.equal(
  placeholders,
  measured.length === 0 ? 1 : 0,
  measured.length === 0
    ? `${DOC}: con el backlog vacío la tabla debe ser solo la fila _${PLACEHOLDER}: ningún fichero de \`src/\` llega a 500 L_`
    : `${DOC}: el backlog no está vacío (${measured.length}), así que sobra la fila _${PLACEHOLDER}..._`
);

const block = docLines.slice(markerAt, headerAt).join('\n');
const ceilingMatch = /Techo vigente:\s*\*\*(\d+)\*\*/.exec(block);
assert.ok(ceilingMatch, `${DOC} live bullet must state "Techo vigente: **N**"`);
assert.equal(
  Number(ceilingMatch[1]),
  measured.length,
  `${DOC} live bullet says "Techo vigente: ${ceilingMatch[1]}" but src/ has ${measured.length} fichero(s) >= 500 L`
);

console.log('=== Live backlog table sync (handoff.md vs src/) ===');
console.log(
  `  [OK] 1. ${DOC} live table parses: ${rawRows.length} row(s), ${placeholders} placeholder, ${declared.length} file row(s)`
);
console.log(
  `  [OK] 2. src/ measured with lineCount: ${measured.length} fichero(s) >= 500 L (${describe(measured)})`
);
console.log(`  [OK] 3. Table, placeholder and "Techo vigente: ${ceilingMatch[1]}" all match the measurement`);
console.log('=== ALL LIVE TABLE SYNC CHECKS PASSED ===');
