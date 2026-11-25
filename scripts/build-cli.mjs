#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Build Script (scripts/build-cli.mjs)
// Bundles cli/main.ts into dist-cli/nmm.bundle.mjs using esbuild
// ─────────────────────────────────────────────────────────

import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const outDir = resolve(root, 'dist-cli');
const outFile = resolve(outDir, 'nmm.bundle.mjs');

mkdirSync(outDir, { recursive: true });

console.log('[*] Compiling ABDNeuModMakr CLI bundle...');

try {
  await build({
    entryPoints: [resolve(root, 'cli/main.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    outfile: outFile,
    banner: {
      js: '#!/usr/bin/env node',
    },
    // Node built-in modules are external
    external: [
      'node:*',
    ],
    sourcemap: false,
    minify: false,
  });

  console.log(`[OK] CLI bundle built successfully: ${outFile}`);
} catch (err) {
  console.error('[ERR] CLI build failed:', err);
  process.exit(1);
}
