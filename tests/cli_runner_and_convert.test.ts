// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CLI Suite: Runner, Schema & Conversion
// ─────────────────────────────────────────────────────────

import { runArgsAndSchemaTests } from './suites/cli/argsAndSchemaPart.ts';
import { runConvertAndBankTests } from './suites/cli/convertAndBankPart.ts';
import { runSfpackPasswordTests } from './suites/cli/sfpackPasswordPart.ts';

console.log('=== CLI Suite: Runner, Schema & Conversion ===');
await runArgsAndSchemaTests();
console.log('  [OK] 1. Arguments, flags, schema, and format catalog verified');

await runConvertAndBankTests();
console.log('  [OK] 2. End-to-end convert, bank build/validate/extract, and batch verified');

await runSfpackPasswordTests();
console.log('=== ALL CLI RUNNER AND CONVERT CHECKS PASSED ===\n');
