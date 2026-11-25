// Fixture de split-suite: un único runner `main()` invocado al final, con el
// harness local `test()` arriba y las llamadas dentro del cuerpo. Sin el modo
// `runnerHarness` el runner entero acaba en el kit y solo la invocación final
// parece una «sección lineal» de una línea.
import assert from 'node:assert/strict';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    console.error(`  FAIL  ${name}: ${(e as Error).message}`);
  }
}

const OFFSET = 5;
const shifted = (n: number): number => n + OFFSET;

async function main(): Promise<void> {
  console.log('runner harness fixture');

  await test('alpha', () => {
    assert.equal(shifted(1), 6);
  });

  console.log('BETWEEN_MARKER');

  await test('beta', () => {
    assert.equal(shifted(2), 7);
  });

  // `const` del cuerpo compartido por dos tests: deben caer en el mismo
  // parcial o el binding no existe en el segundo.
  const pair = [1, 2];
  await test('gamma', () => {
    assert.equal(pair.length, 2);
  });
  await test('delta', () => {
    assert.equal(pair[1], 2);
  });

  console.log(`fixture summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
