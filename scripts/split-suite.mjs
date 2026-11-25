#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Split Suite
//
// Convierte la técnica manual de `phase6_units` y `security_hardening` en una
// herramienta: parte una suite `tests/*.test.ts` en un entry delgado más
// módulos `tests/suites/<slug>/` (kit compartido + parciales < 200 líneas),
// sin tocar una sola aserción.
//
//   node scripts/split-suite.mjs tests/phase6_units.test.ts --plan
//   node scripts/split-suite.mjs tests/phase6_units.test.ts --write
//
// Modos de análisis (auto):
//   sections  — la suite tiene un runner con bloques `{ … }` por sección
//               (patrón phase11: cada bloque se agrupa en un parcial).
//               Si no hay runner, agrupa sentencias top-level por sus marcas
//               `// ── N. …` y las envuelve en `runPartNN`.
//   functions — la suite es una pila de funciones top-level con su
//               orquestación al final (patrón security_hardening: cada función
//               `run*` se reexporta desde un parcial y los helpers van al kit).
//   harness   — la suite son llamadas `await test(nombre, fn)` con un harness
//               de contadores y un resumen final (patrón phase32: el harness y
//               los contadores pasan al kit, cada parcial agrupa llamadas y el
//               entry conserva el resumen).
//   subtests  — la suite es un único `test(nombre, async (t) => { … })` con
//               subtests `await t.test(...)` dentro (patrón block3/block4/
//               phase22): cada subtest es una unidad, los parciales reciben el
//               contexto `t` y el entry reconstruye el test padre.
//   describe  — la suite es un único `describe(...)` top-level con varios
//               `it(...)` dentro (patrón phase32.5): cada `it` es una unidad, los
//               parciales son sincrónicos y el entry reconstruye el describe
//               llamado a los parciales en orden.
//   runnerHarness — la suite tiene un único runner (`main`, `run*`) invocado al
//               final y las llamadas `test(…)` dentro de su cuerpo (patrón
//               phase31/phase47): cada llamada es una unidad, el prólogo y el
//               epílogo del runner se quedan en el entry y el harness local va
//               al kit.
//
// Garantías:
//   · Los imports de cada módulo se derivan del uso real: solo se emiten los
//     nombres que aparecen en su texto, con `import type` cuando únicamente se
//     usan en posición de tipo (exigido por `verbatimModuleSyntax`), y las
//     rutas relativas se recalculan desde la nueva ubicación.
//   · `--plan` no escribe nada, muestra el reparto con líneas por fichero y sale
//     con código 1 si el entry, el kit o un parcial superan `--max-lines`: no
//     puede dar por bueno un reparto que `--write` rechazaría.
//   · `--write` se niega a pisar un directorio con contenido sin `--force` y,
//     tras generar, se autoverifica: el recuento de `assert(…)`/`assert.*(…)` y
//     de `console.log(…)` debe coincidir con el original, ningún parcial puede
//     llegar a `--max-lines`, y un typecheck por la API de TypeScript sobre los
//     ficheros generados debe salir con cero diagnósticos. Si algo falla deja
//     los ficheros para inspección y sale con código 1.
// ─────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const posix = path.posix;

const USAGE = `Uso: node scripts/split-suite.mjs <suite.test.ts> [opciones]

  --plan            Analiza y muestra el reparto sin escribir (por defecto).
  --write           Genera entry, kit y parciales, y se autoverifica.
  --out <dir>       Directorio destino (defecto: tests/suites/<slug>).
  --name <slug>     Slug del directorio (defecto: camelCase del basename).
  --per-part <n>    Unidades por parcial (defecto: 2 en secciones, 1 en funciones).
  --max-lines <n>   Techo de líneas por parcial (defecto: 199).
  --force           Permite escribir sobre un directorio destino no vacío.
  --no-typecheck    Omite el typecheck por API (solo para depurar el script).
  --help            Esta ayuda.`;

function fail(message, code = 2) {
  console.error(`[split-suite] ERROR: ${message}`);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    source: null,
    plan: false,
    write: false,
    out: null,
    name: null,
    perPart: null,
    maxLines: 199,
    force: false,
    typecheck: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) fail(`${arg} necesita un valor`);
      return v;
    };
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      process.exit(0);
    } else if (arg === '--plan') opts.plan = true;
    else if (arg === '--write') opts.write = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--no-typecheck') opts.typecheck = false;
    else if (arg === '--out') opts.out = value();
    else if (arg === '--name') opts.name = value();
    else if (arg === '--per-part') opts.perPart = Number(value());
    else if (arg === '--max-lines') opts.maxLines = Number(value());
    else if (arg.startsWith('--')) fail(`opción desconocida: ${arg}`);
    else if (opts.source === null) opts.source = arg;
    else fail(`argumento extra: ${arg}`);
  }
  if (opts.source === null) fail('falta la suite a partir');
  if (opts.plan && opts.write) fail('--plan y --write son excluyentes');
  if (!opts.plan && !opts.write) opts.plan = true;
  if (opts.perPart !== null && !(Number.isInteger(opts.perPart) && opts.perPart > 0)) fail('--per-part debe ser un entero > 0');
  if (!(Number.isInteger(opts.maxLines) && opts.maxLines > 2)) fail('--max-lines debe ser un entero > 2');
  return opts;
}

// ── Lectura y AST ─────────────────────────────────────────

const posixRel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

function readSource(sourceRel) {
  const abs = path.resolve(ROOT, sourceRel);
  if (!fs.existsSync(abs)) fail(`no existe ${sourceRel}`);
  const text = fs.readFileSync(abs, 'utf8');
  const sf = ts.createSourceFile(sourceRel, text, ts.ScriptTarget.Latest, true);
  return { abs, text, sf, rel: sourceRel, dir: posix.dirname(sourceRel) };
}

function collectImports(sf) {
  const list = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st)) continue;
    const spec = st.moduleSpecifier.text;
    if (!st.importClause) {
      list.push({ spec, sideEffect: true, def: null, ns: null, named: [], typeOnly: false });
      continue;
    }
    const clause = st.importClause;
    const entry = { spec, sideEffect: false, def: null, ns: null, named: [], typeOnly: clause.isTypeOnly };
    if (clause.name) entry.def = clause.name.text;
    const bindings = clause.namedBindings;
    if (bindings) {
      if (ts.isNamespaceImport(bindings)) entry.ns = bindings.name.text;
      else {
        for (const el of bindings.elements) {
          entry.named.push({
            imported: el.propertyName ? el.propertyName.text : el.name.text,
            local: el.name.text,
            typeOnly: clause.isTypeOnly || el.isTypeOnly,
          });
        }
      }
    }
    list.push(entry);
  }
  return list;
}

function collectBindingNames(name, out) {
  if (ts.isIdentifier(name)) out.add(name.text);
  else for (const el of name.elements) if (ts.isBindingElement(el)) collectBindingNames(el.name, out);
}

/**
 * Uso real de un fragmento: nombres leídos (valor y tipo por separado) y
 * nombres declarados dentro del propio fragmento, que nunca se importan.
 */
function usageOf(node) {
  const value = new Set();
  const type = new Set();
  const declared = new Set();
  const visit = (n, inType) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isMemberName =
        p !== undefined &&
        ((ts.isPropertyAccessExpression(p) && p.name === n) ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isQualifiedName(p) && p.right === n) ||
          ((ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p)) && p.name === n));
      if (!isMemberName) (inType ? type : value).add(n.text);
    }
    if (ts.isVariableDeclaration(n)) collectBindingNames(n.name, declared);
    if (ts.isFunctionDeclaration(n) && n.name) declared.add(n.name.text);
    if (ts.isFunctionExpression(n) || ts.isArrowFunction(n)) {
      for (const param of n.parameters) collectBindingNames(param.name, declared);
    }
    if ((ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isClassDeclaration(n)) && n.name) {
      declared.add(n.name.text);
    }
    const nextType = inType || ts.isTypeNode(n);
    ts.forEachChild(n, (child) => visit(child, nextType));
  };
  visit(node, false);
  return { value, type, declared };
}

const isFunctionLike = (name) => /^run/i.test(name);

const sliceLines = (text) => text.split('\n').length;

/** Comentario contiguo (// o bloque) inmediatamente anterior a `pos`. */
function leadingCommentStart(text, pos) {
  const before = text.slice(0, pos);
  const match = before.match(/((?:[ \t]*\/\/[^\n]*\n|[ \t]*\/\*[\s\S]*?\*\/\n?)+)\s*$/);
  return match ? pos - match[1].length : pos;
}

/** Texto de una unidad con los comentarios que la preceden. */
function withLeadingComments(text, node) {
  return text.slice(leadingCommentStart(text, node.getStart()), node.getEnd()).replace(/^\s*\n+/, '').trimEnd();
}

function markerLabel(commentBlock) {
  const line = commentBlock.split('\n').find((l) => l.trim().startsWith('//'));
  if (!line) return null;
  return line.replace(/^\s*\/\/\s*(?:─+\s*)?/, '').replace(/\s*─+\s*$/, '').trim() || null;
}

function exportPrefix(unitText) {
  // El comentario de cabecera no impide exportar: se antepone delante de él.
  const lead = unitText.match(/^(\s*(?:(?:\/\/[^\n]*\n)|(?:\/\*[\s\S]*?\*\/\s*))*\s*)(async\s+function|function|const|let|var|class|type|interface|enum)\b/);
  if (lead === null) return unitText;
  return `${lead[1]}export ${unitText.slice(lead[1].length)}`;
}

/** Indenta solo la primera línea: el bloque ya trae la sangría de su interior. */
const indentFirst = (unitText) => `  ${unitText}`;
/** Desplaza todas las líneas: sentencias o llamadas que vivían a columna 0. */
const indentAll = (unitText) => unitText.split('\n').map((line) => (line.length > 0 ? `  ${line}` : line)).join('\n');

// ── Imports derivados del uso ─────────────────────────────

/** Resuelve un especificador relativo contra el fichero origen y lo recalcula. */
function resolveSpec(fromDir, spec, toDir) {
  if (!spec.startsWith('.')) return spec;
  return relSpec(toDir, posix.normalize(posix.join(fromDir, spec)));
}

/** Ruta relativa con prefijo `./` solo cuando hace falta. */
function relSpec(fromDir, target) {
  const rel = posix.relative(fromDir, target);
  return rel.startsWith('.') ? rel : `./${rel}`;
}

/**
 * Emite las líneas de import necesarias. `needed.value` y `needed.type` son
 * nombres locales del fichero original; los alias se conservan tal cual.
 */
function emitImports(needed, imports, fromDir, toDir) {
  const lines = [];
  const used = new Set();
  const take = (name) => {
    if (used.has(name)) return false;
    used.add(name);
    return true;
  };
  for (const imp of imports) {
    const spec = resolveSpec(fromDir, imp.spec, toDir);
    if (imp.sideEffect) {
      lines.push(`import '${spec}';`);
      continue;
    }
    if (imp.def && needed.value.has(imp.def) && take(imp.def)) {
      lines.push(`import ${imp.def} from '${spec}';`);
    }
    if (imp.ns && needed.value.has(imp.ns) && take(imp.ns)) {
      lines.push(`import * as ${imp.ns} from '${spec}';`);
    }
    const values = [];
    const types = [];
    for (const el of imp.named) {
      if (needed.value.has(el.local)) {
        if (!used.has(el.local)) values.push(el.imported === el.local ? el.local : `${el.imported} as ${el.local}`);
      } else if (needed.type.has(el.local) && !used.has(el.local)) {
        types.push(el.imported === el.local ? el.local : `${el.imported} as ${el.local}`);
      }
    }
    for (const el of imp.named) if (values.includes(el.local) || types.includes(el.local)) used.add(el.local);
    if (values.length > 0) lines.push(`import { ${values.join(', ')} } from '${spec}';`);
    if (types.length > 0) lines.push(`import type { ${types.join(', ')} } from '${spec}';`);
  }
  return lines;
}

/** Imports del kit (`./kit.ts`): valores y tipos en líneas separadas. */
function emitKitImports(kitUsed, kitKinds, kitSpec = './kit.ts') {
  const values = [];
  const types = [];
  for (const name of [...kitUsed].sort()) {
    if (kitKinds.get(name) === 'type') types.push(name);
    else values.push(name);
  }
  const lines = [];
  if (values.length > 0) lines.push(`import { ${values.join(', ')} } from '${kitSpec}';`);
  if (types.length > 0) lines.push(`import type { ${types.join(', ')} } from '${kitSpec}';`);
  return lines;
}

// ── Análisis de la suite ──────────────────────────────────

function topLevelDeclarations(sf) {
  return sf.statements.filter(
    (st) =>
      ts.isFunctionDeclaration(st) ||
      ts.isVariableStatement(st) ||
      ts.isClassDeclaration(st) ||
      ts.isTypeAliasDeclaration(st) ||
      ts.isInterfaceDeclaration(st) ||
      ts.isEnumDeclaration(st)
  );
}

function declaredNamesOf(node) {
  if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) return node.name.text;
  if (ts.isVariableStatement(node)) {
    const names = new Set();
    for (const decl of node.declarationList.declarations) collectBindingNames(decl.name, names);
    return names.size === 1 ? [...names][0] : [...names];
  }
  if ((ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) && node.name) {
    return node.name.text;
  }
  return null;
}

function findRunner(sf, text) {
  const calls = new Set();
  let bootstrap = null;
  for (const st of sf.statements) {
    if (!ts.isExpressionStatement(st)) continue;
    let call = st.expression;
    if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression)) call = call.expression.expression;
    if (!ts.isCallExpression(call)) continue;
    let callee = call.expression;
    while (ts.isPropertyAccessExpression(callee)) callee = callee.expression;
    if (ts.isIdentifier(callee)) calls.add(callee.text);
  }
  const candidates = sf.statements.filter(
    (st) => ts.isFunctionDeclaration(st) && st.name && calls.has(st.name.text) && ts.isBlock(st.body)
  );
  const withBlocks = candidates.find((fn) => fn.body.statements.filter(ts.isBlock).length >= 2) ?? null;
  if (withBlocks === null) return { runner: null, bootstrap: null };
  const bootstrapStatement = sf.statements.find(
    (st) => ts.isExpressionStatement(st) && text.slice(st.getStart(), st.getEnd()).includes(`${withBlocks.name.text}(`)
  );
  bootstrap = bootstrapStatement ? text.slice(bootstrapStatement.getStart(), bootstrapStatement.getEnd()) : null;
  return { runner: withBlocks, bootstrap };
}

function sectionsFromRunner(runner, text) {
  const body = runner.body.statements;
  const firstBlock = body.findIndex(ts.isBlock);
  const lastBlock = body.length - 1 - [...body].reverse().findIndex(ts.isBlock);
  const blocks = [];
  let prevEnd = runner.body.getStart() + 1;
  for (let i = firstBlock; i <= lastBlock; i++) {
    const st = body[i];
    if (!ts.isBlock(st)) {
      fail(`statement suelto entre secciones (línea ${lineOf(runner.body, st)}): mueve esa sentencia dentro de su bloque o deja solo el runner`);
    }
    const before = text.slice(prevEnd, st.getStart());
    blocks.push({
      node: st,
      text: text.slice(st.getStart(), st.getEnd()),
      lines: sliceLines(text.slice(st.getStart(), st.getEnd())),
      label: markerLabel(before),
    });
    prevEnd = st.getEnd();
  }
  const statements = (from, to) => body.slice(from, to).map((st) => text.slice(st.getStart(), st.getEnd()));
  return {
    mode: 'sections',
    prologue: statements(0, firstBlock),
    blocks,
    epilogue: statements(lastBlock + 1, body.length),
    runnerName: runner.name.text,
  };
}

function lineOf(container, node) {
  return container.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;
}

function sectionsLinear(sf, text) {
  const units = [];
  let prevEnd = 0;
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st)) {
      prevEnd = st.getEnd();
      continue;
    }
    if (ts.isFunctionDeclaration(st) || ts.isVariableStatement(st) || ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isEnumDeclaration(st) || ts.isClassDeclaration(st)) {
      continue;
    }
    const unitText = withLeadingComments(text, st);
    units.push({
      node: st,
      text: unitText,
      lines: sliceLines(unitText),
      label: markerLabel(text.slice(prevEnd, st.getStart())),
    });
    prevEnd = st.getEnd();
  }
  if (units.length === 0 || units.every((u) => u.label === null)) return null;
  return { mode: 'sections', prologue: [], blocks: units, epilogue: [], runnerName: null, linear: true };
}

/** La llamada `test(…)`/`it(…)` de una sentencia, ya desenvuelta del `await`. */
const testCallOf = (expr) => {
  const call = ts.isAwaitExpression(expr) ? expr.expression : expr;
  return ts.isCallExpression(call) && ts.isIdentifier(call.expression) && /^(test|it)$/.test(call.expression.text)
    ? call
    : null;
};

/**
 * Unidades de un cuerpo con llamadas `test(…)`/`it(…)`: cada llamada es una
 * unidad y las sentencias sueltas entre llamadas viajan con la siguiente
 * (descartarlas cambia el orden y rompe el recuento de `console.log` que
 * verifica el propio generador).
 */
function callUnits({ body, text, bodyStart, callOf = testCallOf, skip = () => false }) {
  const calls = body.filter((st) => !skip(st) && ts.isExpressionStatement(st) && callOf(st.expression) !== null);
  if (calls.length < 2) return null;
  const first = calls[0];
  const last = calls[calls.length - 1];
  const units = [];
  let prevEnd = bodyStart;
  let pending = [];
  for (const st of body) {
    if (st.getStart() > last.getEnd()) break;
    if (skip(st)) continue;
    const call = ts.isExpressionStatement(st) ? callOf(st.expression) : null;
    if (call === null) {
      // El prólogo (lo anterior a la primera llamada) se queda en el entry.
      if (st.getStart() < first.getStart()) continue;
      pending.push(st);
      continue;
    }
    const unitText = [...pending, st].map((node) => withLeadingComments(text, node)).join('\n');
    const arg = call.arguments[0];
    const name = arg && ts.isStringLiteralLike(arg) ? arg.text : null;
    const labelFrom = pending.length > 0 ? pending[0].getStart() : st.getStart();
    units.push({
      node: st,
      nodes: [...pending, st],
      text: unitText,
      lines: sliceLines(unitText),
      label: markerLabel(text.slice(prevEnd, labelFrom)) ?? name,
    });
    prevEnd = st.getEnd();
    pending = [];
  }
  const texts = (nodes) => nodes.map((node) => withLeadingComments(text, node));
  return {
    units,
    prologue: texts(body.slice(0, body.indexOf(first))),
    epilogue: texts(body.slice(body.indexOf(last) + 1)),
    lastCall: last,
  };
}

/**
 * Un `const`/`let` del cuerpo usado por tests posteriores obliga a mantenerlos
 * en el mismo parcial: cada parcial es una función distinta y el binding no
 * existiría en la otra.
 */
function assignGroups(units) {
  const declaredIn = units.map((u) => {
    const names = new Set();
    for (const node of u.nodes.slice(0, -1)) for (const n of usageOf(node).declared) names.add(n);
    return names;
  });
  const parent = units.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => {
    const [root, child] = [find(a), find(b)].sort((x, y) => x - y);
    if (root !== child) parent[child] = root;
  };
  units.forEach((unit, index) => {
    const used = unitUsage(unit.nodes);
    units.forEach((_, earlier) => {
      if (earlier >= index) return;
      for (const name of declaredIn[earlier]) {
        if (used.value.has(name) || used.type.has(name)) {
          union(index, earlier);
          break;
        }
      }
    });
  });
  units.forEach((unit, index) => {
    unit.group = find(index);
  });
}

function harnessMode(sf, text) {
  const harness = sf.statements.find(
    (st) => ts.isFunctionDeclaration(st) && st.name && /^(test|it)$/.test(st.name.text)
  );
  if (!harness) return null;
  const declarations = new Set(topLevelDeclarations(sf));
  const built = callUnits({
    body: sf.statements,
    text,
    bodyStart: 0,
    skip: (st) => ts.isImportDeclaration(st) || declarations.has(st),
  });
  if (built === null) return null;
  assignGroups(built.units);
  // Lo que sigue a la última llamada lo cubre `trailing`.
  const trailing = text
    .slice(built.lastCall.getEnd(), sf.getEnd())
    .replace(/^\s*\n+/, '')
    .trimEnd();
  return { mode: 'harness', units: built.units, trailing, runnerName: null };
}

/** Nombres de función invocados en una expresión: `main()`, `main().catch(…)`. */
function calledFunctionNames(expr, out) {
  if (ts.isCallExpression(expr)) {
    let callee = expr.expression;
    while (ts.isPropertyAccessExpression(callee)) callee = callee.expression;
    if (ts.isIdentifier(callee)) out.add(callee.text);
    calledFunctionNames(expr.expression, out);
  } else if (ts.isPropertyAccessExpression(expr) || ts.isAwaitExpression(expr) || ts.isParenthesizedExpression(expr)) {
    calledFunctionNames(expr.expression, out);
  }
}

/**
 * Un único runner (`main`, `run*`) invocado al final, con el harness local
 * `test()` arriba y las llamadas `test(…)` dentro de su cuerpo. Sin este modo
 * el runner entero acaba en el kit y solo su invocación parecería una sección
 * (falso «secciones lineales» con un parcial de una línea).
 */
function runnerHarnessMode(sf, text) {
  const harness = sf.statements.find(
    (st) => ts.isFunctionDeclaration(st) && st.name && /^(test|it)$/.test(st.name.text)
  );
  if (!harness) return null;
  const invoked = new Set();
  for (const st of sf.statements) {
    if (ts.isExpressionStatement(st)) calledFunctionNames(st.expression, invoked);
  }
  const runners = sf.statements.filter(
    (st) => ts.isFunctionDeclaration(st) && st.name && invoked.has(st.name.text) && ts.isBlock(st.body)
  );
  if (runners.length !== 1) return null;
  const runner = runners[0];
  // Con bloques `{ … }` el patrón es de secciones y ese modo tiene prioridad.
  if (runner.body.statements.filter(ts.isBlock).length >= 2) return null;
  const built = callUnits({ body: runner.body.statements, text, bodyStart: runner.body.getStart() + 1 });
  if (built === null) return null;
  assignGroups(built.units);
  const name = runner.name.text;
  const bootstrapStatement = sf.statements.find((st) => {
    if (!ts.isExpressionStatement(st)) return false;
    const names = new Set();
    calledFunctionNames(st.expression, names);
    return names.has(name);
  });
  return {
    mode: 'runnerHarness',
    units: built.units,
    prologue: built.prologue,
    epilogue: built.epilogue,
    runnerName: name,
    bootstrap: bootstrapStatement ? text.slice(bootstrapStatement.getStart(), bootstrapStatement.getEnd()) : null,
  };
}

/** La llamada `describe(título, () => { … })` de una sentencia. */
const describeCallOf = (expr) => {
  const call = ts.isAwaitExpression(expr) ? expr.expression : expr;
  return ts.isCallExpression(call) && ts.isIdentifier(call.expression) && call.expression.text === 'describe' ? call : null;
};

/**
 * Un único `describe(...)` top-level con varios `it(...)` dentro (patrón
 * phase32.5): cada `it` es una unidad y el describe se reconstruye en el entry
 * llamando a los parciales en orden. Los parciales son sincrónicos porque
 * `node:test` registra los tests durante la llamada a `describe`.
 */
function describeMode(sf, text) {
  const describes = sf.statements.filter((st) => ts.isExpressionStatement(st) && describeCallOf(st.expression) !== null);
  if (describes.length !== 1) return null;
  const call = describeCallOf(describes[0].expression);
  const fn = call.arguments[1];
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) || !ts.isBlock(fn.body)) return null;
  const built = callUnits({ body: fn.body.statements, text, bodyStart: fn.body.getStart() + 1 });
  if (built === null) return null;
  assignGroups(built.units);
  const title = call.arguments[0];
  return {
    mode: 'describe',
    units: built.units,
    prologue: built.prologue,
    epilogue: built.epilogue,
    describeTitle: text.slice(title.getStart(), title.getEnd()),
  };
}

/** La llamada `t.test(…)`/`t.it(…)` de una sentencia (subtest de node:test). */
const subtestCallOf = (param) => (expr) => {
  const call = ts.isAwaitExpression(expr) ? expr.expression : expr;
  return ts.isCallExpression(call) &&
    ts.isPropertyAccessExpression(call.expression) &&
    /^(test|it)$/.test(call.expression.name.text) &&
    ts.isIdentifier(call.expression.expression) &&
    call.expression.expression.text === param
    ? call
    : null;
};

/**
 * Una única llamada `test(nombre, async (t) => { … })` top-level con subtests
 * `await t.test(...)` dentro (patrón block3/block4/phase22): cada subtest es una
 * unidad y el entry reconstruye el test padre llamando a los parciales con el
 * contexto `t`.
 */
function subtestsMode(sf, text) {
  const parents = sf.statements.filter((st) => {
    if (!ts.isExpressionStatement(st)) return false;
    const call = testCallOf(st.expression);
    if (call === null) return false;
    const fn = call.arguments[1];
    return fn !== undefined && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && ts.isBlock(fn.body);
  });
  if (parents.length !== 1) return null;
  const call = testCallOf(parents[0].expression);
  const fn = call.arguments[1];
  const param = fn.parameters[0]?.name;
  if (!param || !ts.isIdentifier(param)) return null;
  const built = callUnits({
    body: fn.body.statements,
    text,
    bodyStart: fn.body.getStart() + 1,
    callOf: subtestCallOf(param.text),
  });
  if (built === null) return null;
  assignGroups(built.units);
  const title = call.arguments[0];
  return {
    mode: 'subtests',
    units: built.units,
    prologue: built.prologue,
    epilogue: built.epilogue,
    testTitle: text.slice(title.getStart(), title.getEnd()),
    paramName: param.text,
  };
}

function functionsMode(sf, text) {
  const decls = topLevelDeclarations(sf);
  const units = [];
  let prevEnd = 0;
  for (const decl of decls) {
    const name = declaredNamesOf(decl);
    const names = Array.isArray(name) ? name : [name];
    const textUnit = withLeadingComments(text, decl);
    units.push({
      name: names.filter(Boolean).join(','),
      isRunner: names.some((n) => n && isFunctionLike(n)),
      text: textUnit,
      node: decl,
      lines: sliceLines(textUnit),
      label: markerLabel(text.slice(prevEnd, decl.getStart())),
    });
    prevEnd = decl.getEnd();
  }
  if (units.filter((u) => u.isRunner).length < 2) return null;
  return { mode: 'functions', units };
}

/**
 * Reparte unidades en parciales: como máximo `perPart` por parcial y sin pasar
 * de `maxLines` contando 12 líneas de cabecera/imports por fichero.
 * `flushWhenFull` cierra el parcial en cuanto llena la página (bloques de
 * sección, que ya vienen agrupados por su marcador).
 */
const PART_OVERHEAD = 30; // cabecera + imports + firma del parcial

function packParts(units, perPart, maxLines, flushWhenFull = false) {
  const parts = [];
  let current = [];
  const used = () => current.reduce((n, u) => n + u.lines, 0);
  const flush = () => {
    if (current.length > 0) parts.push(current);
    current = [];
  };
  // Solo los grupos con más de un test quedan abiertos; los de uno solo se
  // empaquetan como cualquier unidad.
  const sizes = new Map();
  for (const unit of units) if (unit.group !== undefined) sizes.set(unit.group, (sizes.get(unit.group) ?? 0) + 1);
  const shared = (unit) => unit.group !== undefined && (sizes.get(unit.group) ?? 0) > 1;
  let openGroup = null;
  for (const unit of units) {
    if (current.length > 0) {
      // Un grupo (tests que comparten un `const` del cuerpo) llena su propio
      // parcial: partirlo dejaría el binding fuera del segundo.
      if (openGroup !== null) {
        if (unit.group !== openGroup) {
          flush();
          openGroup = null;
        }
      } else if (shared(unit) || current.length >= perPart || used() + unit.lines + PART_OVERHEAD > maxLines) {
        flush();
      }
    }
    current.push(unit);
    if (openGroup === null && shared(unit)) openGroup = unit.group;
    if (flushWhenFull && openGroup === null && used() + PART_OVERHEAD >= maxLines) flush();
  }
  flush();
  return parts;
}

function analyze(source, opts) {
  const { sf, text } = source;
  const imports = collectImports(sf);
  const { runner, bootstrap } = findRunner(sf, text);
  const runnerCount = sf.statements.filter(
    (st) => ts.isFunctionDeclaration(st) && st.name && /^run/i.test(st.name.text)
  ).length;

  // Harness `await test(...)`: el propio helper `test` parece un runner con
  // dos bloques (try/catch), así que este modo se comprueba primero.
  const harness = harnessMode(sf, text);
  if (harness !== null) {
    const parts = packParts(harness.units, opts.perPart ?? 4, opts.maxLines);
    return { ...harness, imports, bootstrap: null, parts, slug: slugOf(source.rel, opts.name), source };
  }

  // Un único `describe(...)` con varios `it(...)`: el describe entero no cabe
  // en un parcial, así que se parte por `it` y el wrapper se queda en el entry.
  const describe = describeMode(sf, text);
  if (describe !== null) {
    const parts = packParts(describe.units, opts.perPart ?? 2, opts.maxLines);
    return { ...describe, imports, parts, slug: slugOf(source.rel, opts.name), source };
  }

  // Un único `test(nombre, async (t) => …)` con subtests `t.test(...)`.
  const subtests = subtestsMode(sf, text);
  if (subtests !== null) {
    const parts = packParts(subtests.units, opts.perPart ?? 2, opts.maxLines);
    return { ...subtests, imports, parts, slug: slugOf(source.rel, opts.name), source };
  }

  // Un runner único con el harness local dentro: antes que el fallback lineal,
  // que mandaría el runner entero al kit y dejaría un parcial vacío.
  const runnerHarness = runnerHarnessMode(sf, text);
  if (runnerHarness !== null) {
    const parts = packParts(runnerHarness.units, opts.perPart ?? 4, opts.maxLines);
    return { ...runnerHarness, imports, parts, slug: slugOf(source.rel, opts.name), source };
  }

  // Con varias funciones `run*` top-level la suite es una pila de partes
  // (patrón security_hardening); un único runner con bloques es el patrón
  // phase11. El orden evita clasificar una pila como si fuera un runner.
  if (runnerCount < 2 && runner !== null) {
    const sections = sectionsFromRunner(runner, text);
    const parts = packParts(sections.blocks, opts.perPart ?? 2, opts.maxLines, true);
    return { ...sections, imports, bootstrap, parts, slug: slugOf(source.rel, opts.name), source };
  }

  const functions = functionsMode(sf, text);
  if (functions !== null) {
    const runnerUnits = functions.units.filter((u) => u.isRunner);
    const parts = packParts(runnerUnits, opts.perPart ?? 1, opts.maxLines);
    return { ...functions, imports, bootstrap: null, parts, slug: slugOf(source.rel, opts.name), source };
  }

  const linear = sectionsLinear(sf, text);
  if (linear !== null) {
    const parts = packParts(linear.blocks, opts.perPart ?? 2, opts.maxLines);
    return { ...linear, imports, bootstrap: null, parts, slug: slugOf(source.rel, opts.name), source };
  }

  fail('no se reconoce la forma: ni runner con bloques, ni funciones top-level, ni secciones con marcas');
}

function slugOf(sourceRel, explicit) {
  if (explicit) return explicit;
  const base = posix.basename(sourceRel).replace(/\.test\.ts$/, '');
  const words = base.split(/[_-]+/).filter(Boolean);
  return [words[0], ...words.slice(1).map((w) => w[0].toUpperCase() + w.slice(1))].join('');
}

// ── Generación ────────────────────────────────────────────

function unitUsage(nodes) {
  const value = new Set();
  const type = new Set();
  const declared = new Set();
  for (const node of nodes) {
    const u = usageOf(node);
    for (const n of u.value) value.add(n);
    for (const n of u.type) type.add(n);
    for (const n of u.declared) declared.add(n);
  }
  return { value, type, declared };
}

function buildPlan(analysis, opts) {
  const { source, imports, slug } = analysis;
  const outDir = opts.out ?? `tests/suites/${slug}`;
  const entryDir = source.dir;
  const banner = source.text.slice(0, source.sf.statements[0]?.getStart() ?? 0).trim();
  const files = [];

  // Kit: declaraciones top-level que ningún runner usa como local y que algún
  // parcial referencia. Las que no usa nadie se quedan en el entry.
  const runnerNames = new Set();
  for (const part of analysis.parts) {
    for (const unit of part) {
      const name = unit.name ?? null;
      if (name) for (const n of name.split(',')) runnerNames.add(n);
    }
  }
  const decls = topLevelDeclarations(source.sf).map((node) => {
    const name = declaredNamesOf(node);
    const names = Array.isArray(name) ? name : [name];
    // Clases y enums son valores: solo alias e interfaces son `import type`.
    const kind = ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) ? 'type' : 'value';
    return { node, names: names.filter(Boolean), kind };
  });

  // `nodes` incluye las sentencias pendientes que viajan con la llamada: sus
  // referencias también deben generar imports.
  const partUsages = analysis.parts.map((part) => ({ usage: unitUsage(part.flatMap((u) => u.nodes ?? [u.node])) }));
  const kitNames = new Set();
  for (const { usage } of partUsages) {
    for (const decl of decls) {
      if (decl.names.some((n) => runnerNames.has(n))) continue;
      if (decl.names.some((n) => usage.value.has(n) || usage.type.has(n))) decl.names.forEach((n) => kitNames.add(n));
    }
  }
  // Cierre transitivo: un helper del kit puede depender de otro (p. ej. el
  // harness `test` incrementa los contadores `passed`/`failed`).
  for (let changed = true; changed; ) {
    changed = false;
    const kitUsageNow = unitUsage(decls.filter((d) => d.names.some((n) => kitNames.has(n))).map((d) => d.node));
    for (const decl of decls) {
      if (decl.names.some((n) => kitNames.has(n) || runnerNames.has(n))) continue;
      if (decl.names.some((n) => kitUsageNow.value.has(n) || kitUsageNow.type.has(n))) {
        decl.names.forEach((n) => kitNames.add(n));
        changed = true;
      }
    }
  }
  const kitKinds = new Map();
  for (const decl of decls) for (const n of decl.names) if (kitNames.has(n)) kitKinds.set(n, decl.kind);

  const kitDecls = decls.filter((decl) => decl.names.some((n) => kitNames.has(n)));
  const kitUsage = unitUsage(kitDecls.map((d) => d.node));
  const kitText = [
    `// ── ${slug} / kit — fixtures y helpers compartidos ──`,
    '',
    ...emitImports(kitUsage, imports, entryDir, outDir),
    '',
    ...kitDecls.map((d) => exportPrefix(source.text.slice(leadingCommentStart(source.text, d.node.getStart()), d.node.getEnd()).trimEnd())),
  ].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  if (kitDecls.length > 0) files.push({ rel: `${outDir}/kit.ts`, text: kitText, role: 'kit', lines: sliceLines(kitText) });

  // Parciales.
  analysis.parts.forEach((part, index) => {
    const nn = String(index + 1).padStart(2, '0');
    const labels = part.map((u) => u.label ?? (u.name ? u.name : null)).filter(Boolean);
    const usage = partUsages[index].usage;
    const kitUsed = new Set();
    for (const decl of kitDecls) for (const n of decl.names) if (usage.value.has(n) || usage.type.has(n)) kitUsed.add(n);
    const header = `// ── ${slug} / part${nn}${labels.length > 0 ? ` — ${labels.join(' · ')}` : ''} ──`;
    const indentedFromBody =
      (analysis.mode === 'sections' && analysis.linear !== true) ||
      analysis.mode === 'runnerHarness' ||
      analysis.mode === 'describe';
    const indent = indentedFromBody ? indentFirst : indentAll;
    const body = part.map((u) => indent(u.text)).join('\n\n');
    const declarations = analysis.mode === 'functions' ? part.map((u) => exportPrefix(u.text)).join('\n\n') : body;
    const fnName = analysis.mode === 'functions' ? null : `runPart${nn}`;
    const fn = fnName === null ? declarations : partSignature(analysis, fnName, body);
    const typeImports = analysis.mode === 'subtests' ? [`import type { TestContext } from 'node:test';`] : [];
    const textOut = [
      header,
      '',
      ...emitImports(usage, imports, entryDir, outDir),
      ...typeImports,
      ...emitKitImports(kitUsed, kitKinds),
      '',
      fn,
    ]
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd() + '\n';
    files.push({ rel: `${outDir}/part${nn}.ts`, text: textOut, role: 'part', fnName, lines: sliceLines(textOut) });
  });

  // Entry.
  const entryImports = [];
  if (analysis.mode === 'functions') {
    for (const file of files.filter((f) => f.role === 'part')) {
      const exported = [...file.text.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]);
      if (exported.length > 0) {
        entryImports.push(`import { ${exported.join(', ')} } from '${relSpec(entryDir, file.rel)}';`);
      }
    }
  } else {
    for (const file of files) {
      if (file.fnName) entryImports.push(`import { ${file.fnName} } from '${relSpec(entryDir, file.rel)}';`);
    }
  }

  const kitRel = files.find((f) => f.role === 'kit')?.rel;
  const entryText = analysis.mode === 'functions'
    ? buildFunctionsEntry(analysis, source, entryImports, runnerNames, kitDecls, kitKinds, kitRel)
    : analysis.mode === 'harness'
      ? buildHarnessEntry(analysis, source, entryImports, banner, kitKinds, kitRel)
      : analysis.mode === 'describe'
        ? buildDescribeEntry(analysis, source, entryImports, banner, kitKinds, kitRel)
        : analysis.mode === 'subtests'
          ? buildSubtestsEntry(analysis, source, entryImports, banner, kitKinds, kitRel)
          : buildSectionsEntry(analysis, source, entryImports, banner, kitKinds, kitRel);
  files.unshift({ rel: source.rel, text: entryText, role: 'entry', lines: sliceLines(entryText) });
  return { files, outDir, slug };
}

/** Firma de un parcial según el modo: describe es sincrónico y los subtests
 * reciben el contexto `t` del test padre. */
function partSignature(analysis, fnName, body) {
  if (analysis.mode === 'describe') return `export function ${fnName}(): void {\n${body}\n}`;
  if (analysis.mode === 'subtests') {
    return `export async function ${fnName}(${analysis.paramName}: TestContext): Promise<void> {\n${body}\n}`;
  }
  return `export async function ${fnName}(): Promise<void> {\n${body}\n}`;
}

/**
 * Entry de un wrapper (`describe` o `test` padre) que llama a los parciales: el
 * wrapper se queda en el entry y sus imports se derivan del uso real.
 */
function buildWrapperEntry(analysis, source, importLines, banner, kitKinds, kitRel, wrapper) {
  const entryUsage = usageOf(ts.createSourceFile('entry', wrapper, ts.ScriptTarget.Latest, true));
  const sourceImports = emitImports(entryUsage, analysis.imports, source.dir, source.dir);
  const kitUsed = new Set([...entryUsage.value, ...entryUsage.type].filter((n) => kitKinds.has(n)));
  const kitImport = kitRel ? emitKitImports(kitUsed, kitKinds, relSpec(source.dir, kitRel)) : [];
  return [banner, '', ...sourceImports, ...importLines, ...kitImport, '', wrapper]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd() + '\n';
}

function buildDescribeEntry(analysis, source, importLines, banner, kitKinds, kitRel) {
  const partNames = analysis.parts.map((_, i) => `runPart${String(i + 1).padStart(2, '0')}`);
  return buildWrapperEntry(analysis, source, importLines, banner, kitKinds, kitRel, [
    `describe(${analysis.describeTitle}, () => {`,
    ...analysis.prologue.map((st) => `  ${st}`),
    ...partNames.map((name) => `  ${name}();`),
    ...analysis.epilogue.map((st) => `  ${st}`),
    '});',
  ].join('\n'));
}

function buildSubtestsEntry(analysis, source, importLines, banner, kitKinds, kitRel) {
  const param = analysis.paramName;
  const partNames = analysis.parts.map((_, i) => `runPart${String(i + 1).padStart(2, '0')}`);
  return buildWrapperEntry(analysis, source, importLines, banner, kitKinds, kitRel, [
    `test(${analysis.testTitle}, async (${param}) => {`,
    ...analysis.prologue.map((st) => `  ${st}`),
    ...partNames.map((name) => `  await ${name}(${param});`),
    ...analysis.epilogue.map((st) => `  ${st}`),
    '});',
  ].join('\n'));
}

function buildSectionsEntry(analysis, source, importLines, banner, kitKinds, kitRel) {
  const runnerName = analysis.runnerName ?? `run${analysis.slug[0].toUpperCase()}${analysis.slug.slice(1)}Tests`;
  const partNames = analysis.parts.map((_, i) => `runPart${String(i + 1).padStart(2, '0')}`);
  // El prólogo/epílogo se queda en el entry: si usan un helper o constante que
  // acabó en el kit (porque los parciales también lo usan), debe importarlo.
  const entryUsage = usageOf(
    ts.createSourceFile('entry', [...analysis.prologue, ...analysis.epilogue].join('\n'), ts.ScriptTarget.Latest, true)
  );
  const kitUsed = new Set([...entryUsage.value, ...entryUsage.type].filter((n) => kitKinds.has(n)));
  const kitImport = kitRel ? emitKitImports(kitUsed, kitKinds, relSpec(source.dir, kitRel)) : [];
  const body = [];
  for (const st of analysis.prologue) body.push(`  ${st}`);
  body.push('  for (const part of PARTS) await part();');
  for (const st of analysis.epilogue) body.push(`  ${st}`);
  return [
    banner,
    '',
    ...importLines,
    ...kitImport,
    '',
    'const PARTS: ReadonlyArray<() => Promise<void>> = [',
    ...partNames.map((n) => `  ${n},`),
    '];',
    '',
    `async function ${runnerName}(): Promise<void> {`,
    ...body,
    '}',
    '',
    analysis.bootstrap ?? `${runnerName}().catch((err) => {
  console.error(err);
  process.exit(1);
});`,
  ].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

function buildHarnessEntry(analysis, source, importLines, banner, kitKinds, kitRel) {
  const partNames = analysis.parts.map((_, i) => `runPart${String(i + 1).padStart(2, '0')}`);
  const trailingUsage = usageOf(ts.createSourceFile('entry', analysis.trailing, ts.ScriptTarget.Latest, true));
  const kitUsed = new Set([...trailingUsage.value, ...trailingUsage.type].filter((n) => kitKinds.has(n)));
  const kitImport = kitRel ? emitKitImports(kitUsed, kitKinds, relSpec(source.dir, kitRel)) : [];
  return [
    banner,
    '',
    ...importLines,
    ...kitImport,
    '',
    'const PARTS: ReadonlyArray<() => Promise<void>> = [',
    ...partNames.map((n) => `  ${n},`),
    '];',
    '',
    'for (const part of PARTS) await part();',
    '',
    analysis.trailing,
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd() + '\n';
}

function buildFunctionsEntry(analysis, source, importLines, runnerNames, kitDecls, kitKinds, kitRel) {
  const moved = new Set([
    ...analysis.units.filter((u) => u.isRunner).map((u) => u.node),
    ...kitDecls.map((decl) => decl.node),
  ]);
  const removed = source.sf.statements
    .filter((st) => ts.isImportDeclaration(st) || moved.has(st))
    .map((st) => [st.getStart(), st.getEnd()])
    .sort((a, b) => a[0] - b[0]);
  let rest = '';
  let cursor = 0;
  for (const [start, end] of removed) {
    rest += source.text.slice(cursor, start);
    cursor = end;
  }
  rest += source.text.slice(cursor);
  rest = rest.replace(/\n{3,}/g, '\n\n').trim();

  const restUsage = usageOf(ts.createSourceFile('entry', rest, ts.ScriptTarget.Latest, true));
  const used = [...restUsage.value].filter((name) => runnerNames.has(name));
  const entryImports = importLines.filter((line) => used.some((n) => new RegExp(`\\b${n}\\b`).test(line)));
  // La orquestación que se queda en el entry puede usar helpers/constantes que
  // se movieron al kit junto a los runners: se importan desde `kit.ts`.
  const kitUsed = new Set([...restUsage.value, ...restUsage.type].filter((n) => kitKinds.has(n)));
  const kitImport = kitRel ? emitKitImports(kitUsed, kitKinds, relSpec(source.dir, kitRel)) : [];
  const banner = source.text.slice(0, source.sf.statements[0]?.getStart() ?? 0).trim();
  const body = banner !== '' && rest.startsWith(banner) ? rest.slice(banner.length).trimStart() : rest;
  return [banner, entryImports.join('\n'), kitImport.join('\n'), body]
    .filter((chunk) => chunk !== '')
    .join('\n\n')
    .trimEnd() + '\n';
}

// ── Verificación ──────────────────────────────────────────

const countAll = (text, re) => (text.match(re) ?? []).length;
const assertCalls = (text) => countAll(text, /(?<![\w.$])assert\s*\(/g) + countAll(text, /(?<![\w.$])assert\.\w+\s*\(/g);
const consoleLogs = (text) => countAll(text, /console\.log\s*\(/g);

function verifyCounts(original, files) {
  const generated = files.map((f) => f.text).join('\n');
  const rows = [
    { label: 'assert(…) + assert.*(…)', before: assertCalls(original), after: assertCalls(generated) },
    { label: 'console.log(…)', before: consoleLogs(original), after: consoleLogs(generated) },
  ];
  const failed = rows.filter((r) => r.before !== r.after);
  for (const r of rows) {
    console.log(`  ${r.before === r.after ? '[OK]' : '[FAIL]'} ${r.label}: ${r.before} antes / ${r.after} después`);
  }
  return failed.length === 0;
}

function typecheckGenerated(files) {
  const configPath = ts.findConfigFile(ROOT, ts.sys.fileExists, 'tsconfig.tests.json');
  if (!configPath) fail('no encuentro tsconfig.tests.json para el typecheck');
  const host = {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => fail(ts.flattenDiagnosticMessageText(d.messageText, '\n')),
  };
  const config = ts.getParsedCommandLineOfConfigFile(configPath, {}, host);
  const program = ts.createProgram({ rootNames: files.map((f) => path.resolve(ROOT, f.rel)), options: config.options });
  const targets = new Set(files.map((f) => path.resolve(ROOT, f.rel)));
  const diagnostics = ts.getPreEmitDiagnostics(program).filter((d) => d.file && targets.has(path.resolve(d.file.fileName)));
  for (const d of diagnostics) {
    const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    const at = d.file.getLineAndCharacterOfPosition(d.start ?? 0);
    console.log(`  [FAIL] ${posixRel(d.file.fileName)}:${at.line + 1}:${at.character + 1} TS${d.code} ${message}`);
  }
  console.log(`  ${diagnostics.length === 0 ? '[OK]' : '[FAIL]'} typecheck API: ${files.length} ficheros, ${diagnostics.length} diagnóstico(s)`);
  return diagnostics.length === 0;
}

/** Total de líneas `.ts` de `tests/` (mismo criterio que el guard P2.15). */
function testsTotal() {
  const walk = (dir) => {
    const total = { lines: 0 };
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '__pycache__') continue;
        total.lines += walk(rel).lines;
      } else if (entry.name.endsWith('.ts') && !rel.includes('/.selfcheck/')) {
        const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        total.lines += text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
      }
    }
    return total;
  };
  return walk('tests').lines;
}

function run(generated) {
  if (generated === null) return;
  const ok = verifyCounts(generated.original, generated.files) && typecheckGenerated(generated.files);
  const oversized = generated.files.filter((f) => f.lines > generated.maxLines);
  for (const f of oversized) console.log(`  [FAIL] ${f.rel}: ${f.lines} líneas (> ${generated.maxLines})`);
  process.exit(ok && oversized.length === 0 ? 0 : 1);
}

// ── main ──────────────────────────────────────────────────

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const source = readSource(opts.source.replace(/\\/g, '/'));
  if (assertCalls(source.text) === 0 && consoleLogs(source.text) === 0) {
    fail(`${source.rel} no tiene aserciones ni console.log: parece un entry ya partido, nada que partir`);
  }
  const analysis = analyze(source, opts);
  const plan = buildPlan(analysis, opts);

  const kind =
    analysis.mode === 'functions'
      ? 'funciones top-level'
      : analysis.mode === 'harness'
        ? 'harness test(...)'
        : analysis.mode === 'runnerHarness'
          ? 'runner con test() local'
          : analysis.mode === 'describe'
            ? 'describe/it'
            : analysis.mode === 'subtests'
              ? 'test() con subtests t.test'
              : analysis.linear
            ? 'secciones lineales'
            : 'runner con bloques';
  console.log(`=== split-suite: ${source.rel} (${kind}, ${analysis.parts.length} parciales) ===`);
  for (const file of plan.files) {
    console.log(`  ${file.role.padEnd(8)} ${file.rel.padEnd(46)} ${String(file.lines).padStart(4)} L`);
  }
  const total = plan.files.reduce((n, f) => n + f.lines, 0);
  console.log(`  total ${total} L · destino ${plan.outDir} · techo ${opts.maxLines} L por parcial`);
  // Entry, kit y parciales comparten el mismo techo: si alguno se pasa, el
  // reparto no es escribible y `--plan` tampoco puede darlo por bueno.
  const oversized = plan.files.filter((file) => file.lines > opts.maxLines);
  for (const file of oversized) console.log(`  [FAIL] ${file.rel}: ${file.lines} L (> ${opts.maxLines})`);

  if (opts.plan) {
    const entry = plan.files.find((f) => f.role === 'entry');
    console.log('\n--- entry propuesto ---');
    console.log(entry.text.trimEnd().split('\n').slice(0, 30).join('\n'));
    console.log(`\n--- fin del entry (${entry.lines} L) ---`);
    if (oversized.length > 0) {
      console.log(`  [FAIL] ${oversized.length} fichero(s) por encima de ${opts.maxLines} L: --write los rechazaría (parte esa unidad a mano o sube --max-lines)`);
      process.exit(1);
    }
    console.log(`  [OK] plan: assert(…) ${assertCalls(source.text)} · console.log(…) ${consoleLogs(source.text)} · nada escrito (--plan)`);
    process.exit(0);
  }

  const outAbs = path.resolve(ROOT, plan.outDir);
  if (fs.existsSync(outAbs) && fs.readdirSync(outAbs).length > 0 && !opts.force) {
    fail(`${plan.outDir} ya existe y no está vacío; usa --force para pisarlo`);
  }
  fs.mkdirSync(outAbs, { recursive: true });
  for (const file of plan.files) {
    const abs = path.resolve(ROOT, file.rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, file.text, 'utf8');
  }
  console.log(`  [OK] escritos ${plan.files.length} ficheros (entry + ${plan.files.length - 1} módulos)`);
  if (fs.existsSync(path.join(ROOT, 'tests/p2_tests_size_guard.test.ts'))) {
    console.log(`  [NOTA] tests/ suma ahora ${testsTotal()} L: fija TESTS_LINE_BUDGET a ese número en tests/p2_tests_size_guard.test.ts`);
  }
  console.log('=== verificación ===');
  const verified = opts.typecheck ? { original: source.text, files: plan.files, maxLines: opts.maxLines } : null;
  if (verified === null) {
    verifyCounts(source.text, plan.files);
    console.log('  [SKIP] typecheck (--no-typecheck)');
    process.exit(0);
  }
  run(verified);
}

main();
