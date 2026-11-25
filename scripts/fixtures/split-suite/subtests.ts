// Fixture de split-suite: una única llamada `test(nombre, async (t) => …)` con
// subtests dentro del contexto. Sin este modo la suite no se reconoce.
import assert from 'node:assert/strict';
import { test } from 'node:test';

function doubled(n: number): number {
  return n * 2;
}

test('subtests fixture', async (t) => {
  console.log('subtests start');

  await t.test('alpha', () => {
    assert.equal(doubled(2), 4);
  });

  console.log('BETWEEN_MARKER');

  await t.test('beta', async () => {
    assert.equal(doubled(3), 6);
  });
});
