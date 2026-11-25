// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CLI Suite: Canonical .abdbank Contract
// ─────────────────────────────────────────────────────────

import { runAbdbankContractTests } from './suites/cli/abdbankContractPart.ts';

console.log('=== CLI Suite: Canonical .abdbank Contract ===');
await runAbdbankContractTests();
console.log('  [OK] 1. buildCanonicalAbdbank produces valid PKZIP container');
console.log('  [OK] 2. manifest.json is entries[0] and serialized compact');
console.log('  [OK] 3. wavePool deduplication & ID formatting contract satisfied');
console.log('  [OK] 4. validateAbdbankBytes validates 100% compliance');
console.log('  [OK] 5. inspectAbdbankBytes and parseAbdbankPreset succeed');
console.log('=== ALL CLI ABDBANK CONTRACT CHECKS PASSED ===\n');
