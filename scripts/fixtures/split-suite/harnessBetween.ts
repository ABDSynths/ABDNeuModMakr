// Fixture de split-suite: harness `await test(...)` con una cabecera
// `console.log` ENTRE dos llamadas. El generador debe conservarla y colocarla
// antes de la llamada siguiente (recuento y orden), no descartarla. Además, un
// helper del kit (`summaryLine`) se usa dentro del harness y en el resumen final
// que se queda en el entry: el entry debe importarlo del kit, no redefinirlo.
import assert from 'node:assert/strict';

let passed = 0;
let failed = 0;

function summaryLine(p: number, f: number): string {
  return `${p} passed, ${f} failed`;
}

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name} (${summaryLine(passed, failed)})`);
  } catch (e) {
    failed++;
    console.error(`  FAIL  ${name}: ${(e as Error).message}`);
  }
}

await test('alpha', () => {
  assert.equal(passed, 0);
});

console.log('BETWEEN_MARKER');

await test('beta', () => {
  assert.equal(failed, 0);
});

console.log(`harness summary: ${summaryLine(passed, failed)}`);
