// Fixture de split-suite: helper y constante usados en prólogo, epílogo y parciales.
import assert from 'node:assert/strict';

const OFFSET = 4;

function shifted(n: number): number {
  return n + OFFSET;
}

async function runFixture(): Promise<void> {
  console.log('prologue', shifted(0));
  {
    // ── 1. primera sección
    assert.equal(shifted(1), 5);
  }
  {
    // ── 2. segunda sección
    assert.equal(shifted(2), 6);
  }
  console.log('epilogue', OFFSET);
}

runFixture().catch((err) => {
  console.error(err);
  process.exit(1);
});
