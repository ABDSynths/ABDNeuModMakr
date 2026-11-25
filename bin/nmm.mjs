#!/usr/bin/env node
// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Launcher (bin/nmm.mjs)
// ─────────────────────────────────────────────────────────

import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const bundlePath = resolve(__dirname, '../dist-cli/nmm.bundle.mjs');

if (existsSync(bundlePath)) {
  const { runCli } = await import(bundlePath);
  const code = await runCli(process.argv);
  process.exit(code);
} else {
  const { spawnSync } = await import('node:child_process');
  const tsPath = resolve(__dirname, '../cli/main.ts');
  const isWin = process.platform === 'win32';
  const cmd = isWin ? 'npx.cmd' : 'npx';
  const res = spawnSync(cmd, ['tsx', tsPath, ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(res.status ?? 0);
}
