#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CSS selector audit (repetible tras cada rediseño)
//
// Lista selectores sin consumidor y selectores duplicados en la cascada
// de src/styles/**.css. El análisis vive en scripts/lib/cssAudit.mjs.
//
// Uso: node scripts/audit-css.mjs [--strict]
// Sin flags solo informa (exit 0). Con --strict sale 1 si hay muertos.
// ─────────────────────────────────────────────────────────

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditCss } from './lib/cssAudit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STRICT = process.argv.includes('--strict');
const { consumers, stylesheets, rules, selectors, dead, duplicates } = auditCss(root);

console.log(`CSS selector audit: ${stylesheets.length} stylesheets, ${rules.length} rules, ${selectors} selectors`);
console.log(
  `Consumers: src/**/*.ts, index.html, vendor/** (${consumers.classTokens.size} class tokens, ` +
    `${consumers.idTokens.size} ids, ${consumers.attrValues.size} attributes)`
);
console.log(`\nDEAD SELECTORS (sin productor de clase/id/atributo): ${dead.length}`);
for (const item of dead) {
  console.log(`${item.file}:${item.line}  ${item.selector}${item.context ? `  [${item.context}]` : ''}`);
}

console.log(`\nDUPLICATED SELECTORS (mismo selector en >1 regla): ${duplicates.length}`);
for (const entry of duplicates) {
  console.log(`${entry.selector}  x${entry.at.length}`);
  const extra = entry.at.length > 4 ? `  +${entry.at.length - 4}` : '';
  console.log(`  ${entry.at.slice(0, 4).join('  ')}${extra}`);
}

if (STRICT && dead.length > 0) process.exit(1);
