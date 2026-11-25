// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — CLI Suite: Docs Sync Guard
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { COMMAND_REGISTRY } from '../cli/schema/commandRegistry.ts';

const docPath = resolve(process.cwd(), 'DOCS/CLI_REFERENCE.md');
assert.ok(existsSync(docPath), 'DOCS/CLI_REFERENCE.md must exist');

const docContent = readFileSync(docPath, 'utf-8');
assert.ok(docContent.length > 500, 'CLI reference must not be empty');

for (const cmd of COMMAND_REGISTRY) {
  assert.ok(
    docContent.toLowerCase().includes(`## \`nmm ${cmd.name}\``) ||
    docContent.toLowerCase().includes(`### \`nmm ${cmd.name}\``) ||
    docContent.toLowerCase().includes(`\`nmm ${cmd.name}`),
    `CLI reference must document command '${cmd.name}'`
  );
}

console.log('=== CLI Suite: Docs Sync Guard ===');
console.log('  [OK] 1. DOCS/CLI_REFERENCE.md exists and is populated');
console.log('  [OK] 2. All CLI commands are documented in CLI reference');
console.log('=== ALL CLI DOCS SYNC CHECKS PASSED ===\n');
