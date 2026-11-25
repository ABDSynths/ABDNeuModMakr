// Fixture de split-suite: helper y constante usados en los runners y en la orquestación.
import assert from 'node:assert/strict';

const OFFSET = 3;

function shifted(n: number): number {
  return n + OFFSET;
}

async function runFirst(): Promise<void> {
  assert.equal(shifted(1), 4);
}

async function runSecond(): Promise<void> {
  assert.equal(shifted(2), 5);
}

async function main(): Promise<void> {
  console.log('orchestration', shifted(0));
  for (const run of [runFirst, runSecond]) await run();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
