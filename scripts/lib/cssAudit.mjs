// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CSS selector audit core
//
// Parsea src/styles/**.css y calcula:
//   - selectores sin consumidor: ninguno de sus ids, clases o atributos
//     aparece producido por src/**, index.html o vendor/**
//   - selectores duplicados en la cascada: el mismo selector normalizado
//     declarado en más de una regla
//
// El índice de consumidores vive en scripts/lib/cssConsumers.mjs y la CLI
// en scripts/audit-css.mjs.
// ─────────────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadConsumers, rel, walk } from './cssConsumers.mjs';

function skipBlock(src, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote && src[i - 1] !== '\\') quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i + 1;
  }
  return src.length;
}

function countLines(src, from, to) {
  let n = 0;
  for (let i = from; i < to; i++) if (src[i] === '\n') n++;
  return n;
}

export function parseCss(file, raw) {
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const rules = [];
  const at = [];
  let buf = '';
  let bufLine = 1;
  let line = 1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '\n') line++;
    if (c === ';') {
      buf = '';
      continue;
    }
    if (c === '}') {
      at.pop();
      buf = '';
      continue;
    }
    if (c !== '{') {
      if (buf.trim() === '') bufLine = line;
      buf += c;
      continue;
    }
    const prelude = buf.trim();
    const selLine = bufLine;
    buf = '';
    if (prelude.startsWith('@')) {
      if (/^@(media|supports|container|layer|scope)\b/.test(prelude)) {
        at.push(prelude.replace(/\s+/g, ' '));
        continue;
      }
    } else if (prelude) {
      rules.push({ file, line: selLine, selector: prelude.replace(/\s+/g, ' '), context: at.join(' / ') });
    }
    const end = skipBlock(css, i);
    line += countLines(css, i, end);
    i = end - 1;
  }
  return rules;
}

export function splitSelectors(selector) {
  const out = [];
  let depth = 0;
  let quote = null;
  let cur = '';
  for (const c of selector) {
    if (quote) {
      cur += c;
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
      cur += c;
    } else if (c === '(' || c === '[') {
      depth++;
      cur += c;
    } else if (c === ')' || c === ']') {
      depth--;
      cur += c;
    } else if (c === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
}

const ATTR_SELECTOR = /\[\s*([\w-]+)\s*(?:[~|^$*]?=\s*(?:"([^"]*)"|'([^']*)'|([^\]]*?)))?\s*\]/g;

// Las clases dentro de :not(...) no son requisito para que el selector case.
function stripNot(selector) {
  let out = selector;
  for (let idx = out.indexOf(':not('); idx !== -1; idx = out.indexOf(':not(')) {
    let depth = 0;
    let end = idx + 4;
    for (; end < out.length; end++) {
      if (out[end] === '(') depth++;
      else if (out[end] === ')' && --depth === 0) break;
    }
    out = out.slice(0, idx) + out.slice(end + 1);
  }
  return out;
}

function identifiers(selector) {
  const classes = new Set();
  const ids = new Set();
  const attrs = [];
  const bare = selector.replace(/\[[^\]]*\]/g, ' ');
  for (const m of bare.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) classes.add(m[1]);
  for (const m of bare.matchAll(/#([A-Za-z_][\w-]*)/g)) ids.add(m[1]);
  for (const m of selector.matchAll(ATTR_SELECTOR)) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4];
    if (value === undefined && !name.startsWith('data-')) continue;
    attrs.push({ name, value });
  }
  return { classes, ids, attrs };
}

function isDead(selector, consumers) {
  const { classes, ids, attrs } = identifiers(stripNot(selector));
  if (classes.size === 0 && ids.size === 0 && attrs.length === 0) return false;
  for (const name of classes) if (!consumers.isClassProduced(name)) return true;
  for (const id of ids) if (!consumers.idTokens.has(id)) return true;
  for (const { name, value } of attrs) {
    const values = consumers.attrValues.get(name);
    if (!values) return true;
    if (value !== undefined && value !== null && !values.has(value)) return true;
  }
  return false;
}

export function auditCss(root) {
  const consumers = loadConsumers(root);
  const stylesheets = walk(path.join(root, 'src', 'styles'), ['.css']);
  const rules = stylesheets.flatMap((file) => parseCss(rel(root, file), readFileSync(file, 'utf8')));
  const dead = [];
  const seen = new Map();
  let selectors = 0;
  for (const rule of rules) {
    for (const selector of splitSelectors(rule.selector)) {
      selectors++;
      if (isDead(selector, consumers)) dead.push({ ...rule, selector });
      const key = selector.toLowerCase().replace(/\s*([>+~])\s*/g, '$1');
      if (!seen.has(key)) seen.set(key, { selector, at: [] });
      const where = `${rule.file}:${rule.line}${rule.context ? ` [${rule.context}]` : ''}`;
      seen.get(key).at.push(where);
    }
  }
  const duplicates = [...seen.values()]
    .filter((entry) => entry.at.length > 1)
    .sort((a, b) => b.at.length - a.at.length);
  return { consumers, stylesheets, rules, selectors, dead, duplicates };
}
