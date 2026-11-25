// ── Phase 31 suite / kit — runner PASS/FAIL/SKIP y resumen final ──

let passed = 0;
let failed = 0;
let skipped = 0;

export async function test(
  name: string,
  fn: () => void | 'skip' | Promise<void | 'skip'>
): Promise<void> {
  try {
    const r = await fn();
    if (r === 'skip') {
      skipped++;
      console.log(`  SKIP  ${name} (real MPC corpus not available)`);
      return;
    }
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${(e as Error).message}`);
  }
}

/** Cierra la suite con el mismo resumen y el mismo exit code que el original. */
export function summarize(): void {
  console.log(`\n${passed}/${passed + failed} passed${skipped ? `, ${skipped} skipped` : ''}`);
  if (failed > 0) process.exit(1);
}
