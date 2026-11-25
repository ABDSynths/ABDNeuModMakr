// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CSS consumer index
//
// Indexa los productores reales de clases, ids y atributos en src/**/*.ts,
// index.html y vendor/**: class="...", className =, classList.*,
// id="...", setAttribute(...), dataset.* y atributos data-*/aria-*.
// En vendor/ cualquier literal entrecomillado cuenta como clase (los
// componentes montan clases con arrays y .join(' '), no solo con class=).
// ─────────────────────────────────────────────────────────
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '__pycache__', '.freebuff']);

export function walk(dir, exts) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

export const rel = (root, file) => path.relative(root, file).split(path.sep).join('/');

const ATTR_LITERAL = /(?<!\[)\b([A-Za-z][\w-]*)\s*\+?=\s*\\?(?:"([^"]*)"|'([^']*)')/g;
const CLASS_BACKTICK = /\b(?:className|class)\s*=\s*`([^`]*)`/g;
const CLASS_LIST = /\bclassList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g;
const CLASS_LIST_LITERAL = /['"`]([^'"`]*)['"`]/g;
const DATASET_ASSIGN = /\bdataset\.([A-Za-z]\w*)\s*=\s*([^;\n]*)/g;
const RHS_QUOTED = /['"`]([^'"`]*)['"`]/g;
const SET_ATTRIBUTE = /setAttribute\(\s*['"](class|id|data-[\w-]+|aria-[\w-]+)['"]\s*,\s*['"]([^'"]*)['"]/g;
const ANY_QUOTED = /['"`]([^'"`\n]*)['"`]/g;
const CLASS_HINT = /\b(\w*[Cc]lass\w*)\s*[:=]\s*([^;]{0,400})/g;
const normClass = (name) => name.toLowerCase().replace(/[-_]/g, '');
const unescape = (value) => value.replace(/\\+$/, '');

function literal(value) {
  const clean = unescape(value);
  return clean.includes('${') ? null : clean.trim() || null;
}

export function loadConsumers(root) {
  const classTokens = new Set();
  const normClassTokens = new Set();
  const idTokens = new Set();
  const attrValues = new Map();
  const dynPrefixes = new Set();
  const vendorDir = path.join(root, 'vendor');
  const files = [
    ...walk(path.join(root, 'src'), ['.ts']),
    path.join(root, 'index.html'),
    ...walk(vendorDir, ['.js', '.mjs', '.ts', '.html']),
  ];
  const add = (token) => {
    if (!token) return;
    classTokens.add(token);
    normClassTokens.add(normClass(token));
  };
  const addAttr = (name, value) => {
    if (!attrValues.has(name)) attrValues.set(name, new Set());
    attrValues.get(name).add(value);
  };
  const addClassList = (raw) => {
    for (const m of raw.matchAll(/([A-Za-z][\w-]*?)\$\{/g)) dynPrefixes.add(m[1]);
    const holes = [];
    const flat = raw.replace(/\$\{([\s\S]*?)\}/g, (_, expr) => {
      holes.push(expr);
      return ' ';
    });
    flat.split(/\s+/).forEach(add);
    for (const expr of holes) {
      for (const quoted of expr.matchAll(CLASS_LIST_LITERAL)) quoted[1].split(/\s+/).forEach(add);
    }
  };

  for (const file of files) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    if (file.startsWith(vendorDir)) {
      for (const quoted of text.matchAll(ANY_QUOTED)) quoted[1].split(/\s+/).forEach(add);
    }
    for (const m of text.matchAll(ATTR_LITERAL)) {
      const name = m[1].toLowerCase();
      const value = unescape(m[2] ?? m[3]);
      if (name === 'class' || name === 'classname') addClassList(value);
      else if (name === 'id') {
        const id = literal(value);
        if (id) idTokens.add(id);
      } else addAttr(name, literal(value));
    }
    for (const m of text.matchAll(CLASS_BACKTICK)) addClassList(m[1]);
    for (const m of text.matchAll(CLASS_HINT)) {
      if (/^(?:class|className)$/i.test(m[1]) && /^\s*["'`]/.test(m[2])) continue;
      for (const quoted of m[2].matchAll(ANY_QUOTED)) addClassList(quoted[1]);
    }
    for (const m of text.matchAll(CLASS_LIST)) {
      for (const quoted of m[1].matchAll(CLASS_LIST_LITERAL)) addClassList(quoted[1]);
    }
    for (const m of text.matchAll(DATASET_ASSIGN)) {
      const name = 'data-' + m[1].replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
      const values = [...m[2].matchAll(RHS_QUOTED)].map((q) => literal(q[1])).filter(Boolean);
      for (const value of values) addAttr(name, value);
      if (values.length === 0) addAttr(name, null);
      for (const value of values) add(value);
    }
    for (const m of text.matchAll(SET_ATTRIBUTE)) {
      const [, name, value] = m;
      if (name === 'class') addClassList(value);
      else if (name === 'id') idTokens.add(value.trim());
      else addAttr(name, literal(value));
    }
    for (const m of text.matchAll(/\bdataset\.([A-Za-z]\w*)/g)) {
      addAttr('data-' + m[1].replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), null);
    }
    for (const m of text.matchAll(/\b(?:data|aria)-[a-z0-9-]+/g)) addAttr(m[0], null);
  }

  const isClassProduced = (name) => {
    if (classTokens.has(name) || normClassTokens.has(normClass(name))) return true;
    for (const prefix of dynPrefixes) if (name.startsWith(prefix)) return true;
    return false;
  };
  return { classTokens, idTokens, attrValues, dynPrefixes, files, isClassProduced };
}
