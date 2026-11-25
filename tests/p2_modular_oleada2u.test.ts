import assert from 'node:assert/strict';
import {
  CANONICAL_UI_TARGETS,
  buildNeuronSystemPrompt,
  getNeuronKnowledgeBase,
} from '../src/core/ai/copilot/neuronManualKb.ts';
import { assertBarrelCoverage } from './support/barrels.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/core/ai/copilot/neuronManualKb.ts';
const DIR = 'src/core/ai/copilot/manualKb';
const BARREL = `${DIR}/index.ts`;
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  assert.equal(/:\s*any\b|\bas\s+any\b|<any>/.test(text), false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} manualKb modules strictly < 200 lines, any-free`);

// 2. La fachada solo re-exporta y conserva los tres simbolos publicos.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
assert.equal(/\bfunction\b/.test(shell), false, `${SHELL} must not keep logic after the split`);
for (const symbol of ['CANONICAL_UI_TARGETS', 'buildNeuronSystemPrompt', 'getNeuronKnowledgeBase']) {
  assert.ok(shell.includes(symbol), `${SHELL} lost ${symbol}`);
}
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line facade over 3 public symbols`);

// 3. Base de conocimiento: 28 articulos en orden, ambos idiomas y ids unicos.
const es = getNeuronKnowledgeBase('es');
const en = getNeuronKnowledgeBase('en');
assert.equal(es.length, 28, `expected 28 articles, got ${es.length}`);
assert.equal(en.length, 28);
assert.equal(es[0].id, 'kb-workflow-start');
assert.equal(es[27].id, 'kb-honesty-limits');
assert.equal(new Set(es.map((a) => a.id)).size, 28, 'article ids must be unique');
for (let i = 0; i < es.length; i++) {
  assert.equal(es[i].id, en[i].id, `article ${i} order differs between locales`);
  assert.ok(es[i].title.length > 0 && en[i].title.length > 0, `article ${i} lost a title`);
  assert.ok(es[i].howToFixSteps.length > 0, `article ${i} lost its steps`);
}
assert.notEqual(es[0].title, en[0].title, 'locales must stay translated');
console.log(`  [OK] 3. ${es.length} articles in order, unique ids, bilingual titles and steps`);

// 4. Targets canonicos y coherencia con los uiTargets de cada articulo.
assert.equal(CANONICAL_UI_TARGETS.length, 28, 'canonical target list changed');
assert.equal(new Set(CANONICAL_UI_TARGETS).size, 28, 'canonical targets must be unique');
const allowed = new Set<string>(CANONICAL_UI_TARGETS);
const dangling = es.flatMap((a) => (a.uiTargets ?? []).map((t) => t.targetId)).filter((id) => !allowed.has(id));
assert.deepEqual(dangling, [], `articles point at unknown targets: ${dangling.join(', ')}`);
console.log('  [OK] 4. 28 canonical targets and every article uiTarget resolves');

// 5. Prompt del sistema: mismas directrices por idioma y la lista completa incrustada.
const esPrompt = buildNeuronSystemPrompt('es');
const enPrompt = buildNeuronSystemPrompt('en');
assert.ok(esPrompt.includes(CANONICAL_UI_TARGETS.join(', ')), 'ES prompt must embed every target id');
assert.ok(enPrompt.includes(CANONICAL_UI_TARGETS.join(', ')), 'EN prompt must embed every target id');
assert.match(esPrompt, /^Eres el Asistente Experto/);
assert.match(enPrompt, /^You are the Expert Copilot/);
console.log('  [OK] 5. Both system prompts keep their guidelines and the full target list');

// 6. Barrel cubierto y registrado; el orquestador sale del backlog >= 500.
assertBarrelCoverage({ barrel: BARREL, dir: DIR, private: ['index'] });
assert.ok(
  read('tests/p2_barrels_contract.test.ts').includes(
    "B('src/core/ai/copilot/manualKb/index.ts', 'src/core/ai/copilot/manualKb'"
  ),
  'the barrels contract must register the manualKb barrel'
);
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.includes(SHELL), false, `${SHELL} must leave the >= 500 line backlog`);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
for (const [file, name] of [
  ['tests/p2_modular_oleada2e.test.ts', 'MAX_LEGACY_OVER_500'],
  ['tests/p2_modular_oleada2j.test.ts', 'MAX_OVER_500'],
  ['tests/p2_modular_oleada2l.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2m.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2n.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2o.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2p.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2q.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2r.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2s.test.ts', 'BACKLOG_CEILING'],
  ['tests/p2_modular_oleada2t.test.ts', 'BACKLOG_CEILING'],
] as const) {
  assert.ok(read(file).includes(`const ${name} = ${BACKLOG_CEILING};`), `${file} must keep ${name} at ${BACKLOG_CEILING}`);
}
console.log(`  [OK] 6. Barrel registered and >= 500 backlog down to ${over500.length} (ceiling ${BACKLOG_CEILING})`);
console.log('=== ALL P2.24 OLEADA 2U MODULAR CHECKS PASSED ===');
