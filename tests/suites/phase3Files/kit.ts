// ── Phase 3 suite / kit — aserción compartida ──

export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}
