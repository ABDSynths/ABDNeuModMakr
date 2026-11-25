import assert from 'node:assert/strict';
import {
  MAX_SAMPLER_DEFINITION_TEXT_BYTES,
  MAX_SAMPLER_PRESET_REGIONS,
  listZipSamplerProgramsCapped,
  parseUniversalSamplerCapped,
} from '../src/core/import/rawSamplerParsers.ts';
import { assertRegionTagCountSafe } from '../src/core/import/rawSampler/index.ts';
import { lineCount, read, walk } from './support/sourceScan.ts';

const SHELL = 'src/core/import/rawSamplerParsers.ts';
const DIR = 'src/core/import/rawSampler';
const BACKLOG_CEILING = 0;

// 1. Modulos del directorio: < 200 lineas y cero `any`.
const modules = walk(DIR, ['.ts']);
for (const rel of modules) {
  const text = read(rel);
  assert.ok(lineCount(text) < 200, `${rel} exceeds 199 lines (${lineCount(text)})`);
  const hasAny = new RegExp(String.raw`:\s*any\b|\bas\s+any\b|<any>`).test(text);
  assert.equal(hasAny, false, `${rel} must have zero any`);
}
console.log(`  [OK] 1. ${modules.length} rawSampler modules strictly < 200 lines, any-free`);

// 2. El original queda como orquestador: re-exports, sin funciones propias.
const shell = read(SHELL);
assert.ok(lineCount(shell) < 200, `${SHELL} should stay below 200 lines (${lineCount(shell)})`);
assert.equal(new RegExp(String.raw`\bfunction\b`).test(shell), false, `${SHELL} must not keep logic after the split`);
for (const symbol of [
  'MAX_SAMPLER_DEFINITION_TEXT_BYTES',
  'MAX_SAMPLER_PRESET_REGIONS',
  'listZipSamplerProgramsCapped',
  'parseUniversalSamplerCapped',
]) {
  assert.ok(shell.includes(symbol), `${SHELL} lost ${symbol}`);
}
assert.ok(
  shell.includes("export * from '@abdsynths/shared/formats/sampler/rawSamplerParsers.ts'"),
  `${SHELL} must keep the vendor star re-export`
);
console.log(`  [OK] 2. ${SHELL} is a ${lineCount(shell)}-line orchestrator over 4 capped symbols + vendor API`);

// 3. Topes de la compuerta sin cambios.
assert.equal(MAX_SAMPLER_DEFINITION_TEXT_BYTES, 8 * 1024 * 1024);
assert.equal(MAX_SAMPLER_PRESET_REGIONS, 16384);

// 4. Compuerta de tamano: texto por encima del tope se rechaza antes del vendor.
const oversized = ' '.repeat(MAX_SAMPLER_DEFINITION_TEXT_BYTES + 1);
await assert.rejects(parseUniversalSamplerCapped('huge.sfz', oversized), (err: Error) => {
  assert.ok(err.message.includes('Sampler definition too large'), err.message);
  assert.ok(err.message.includes('huge.sfz'), err.message);
  assert.ok(err.message.includes('max 8388608'), err.message);
  return true;
});
console.log('  [OK] 3-4. Gate constants intact and oversized text rejected pre-vendor');

// 5. Pre-conteo de etiquetas: frontera exacta del tope y semantica de palabra del vendor.
const atCap = '<sample'.repeat(MAX_SAMPLER_PRESET_REGIONS);
assert.doesNotThrow(() => assertRegionTagCountSafe('at-cap.dspreset', atCap));
assert.throws(
  () => assertRegionTagCountSafe('over-cap.dspreset', `${atCap}<sample`),
  (err: Error) => {
    assert.ok(err.message.includes('declares too many region tags'), err.message);
    assert.ok(err.message.includes('over-cap.dspreset'), err.message);
    assert.ok(err.message.includes('>16384'), err.message);
    assert.ok(err.message.includes('pre-parse'), err.message);
    return true;
  }
);
// `<samples>` no es etiqueta de region (tras el tag viene `s`), asi que no consume tope.
assert.doesNotThrow(() =>
  assertRegionTagCountSafe('wrappers.dspreset', '<samples>'.repeat(MAX_SAMPLER_PRESET_REGIONS + 1))
);
// Integracion: el mismo exceso aborta dentro del parser acotado, antes del vendor.
const bomb = '<sample'.repeat(MAX_SAMPLER_PRESET_REGIONS + 1);
await assert.rejects(parseUniversalSamplerCapped('bomb.dspreset', bomb), (err: Error) => {
  assert.ok(err.message.includes('declares too many region tags'), err.message);
  assert.ok(err.message.includes('bomb.dspreset'), err.message);
  return true;
});
console.log('  [OK] 5. Region-tag pre-count: exact cap passes, cap+1 rejects, <samples> ignored');

// 6. Listado acotado: un buffer ajeno no es contenedor y el vendor no lista nada.
assert.deepEqual(await listZipSamplerProgramsCapped('plain.bin', new ArrayBuffer(8)), []);
console.log('  [OK] 6. listZipSamplerProgramsCapped leaves non-containers to the vendor');

// 7. El orquestador sale del backlog y ningun techo de oleada puede subir de 0.
const over500 = walk('src', ['.ts', '.css']).filter((rel) => lineCount(read(rel)) >= 500);
assert.equal(over500.length, BACKLOG_CEILING, `>= 500 line backlog is ${over500.length}, expected ${BACKLOG_CEILING}`);
const waveSuites = walk('tests', ['.test.ts']).filter((rel) => {
  const name = rel.slice('tests/'.length);
  return name.startsWith('p2_modular_oleada2') && !name.includes('/');
});
for (const rel of waveSuites) {
  for (const raw of read(rel).split('\n')) {
    const line = raw.trim();
    const isCeiling = ['MAX_LEGACY_OVER_500', 'MAX_OVER_500', 'BACKLOG_CEILING'].some((name) =>
      line.startsWith(`const ${name} =`)
    );
    if (isCeiling) assert.ok(line.endsWith('= 0;'), `${rel} must keep the >= 500 ceiling at 0 (${line})`);
  }
}
console.log(`  [OK] 7. >= 500 backlog at ${over500.length} and ${waveSuites.length} wave suites still capped at 0`);
console.log('=== ALL P2.23 OLEADA 2S MODULAR CHECKS PASSED ===');
