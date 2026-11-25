// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Unified Continuous Test Runner
// Discovers every `tests/**` `*.test.ts` suite, refuses to run when a suite
// could be silently skipped, and prints a structured summary table.
// Cada suite corre con su propio techo (`ABD_SUITE_TIMEOUT_MS`, 180 s por
// defecto): si cuelga, se mata su arbol, se reporta el fallo con su log y la
// bateria continua con las demas.
// ─────────────────────────────────────────────────────────

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { SUITE_TIMEOUT_MS, logTail, runSuite, type TestResult } from './support/suiteRunner.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SUITE_SUFFIX = '.test.ts';
const TEST_LIKE_RE = /\.test\b/i;
const RULE = '================================================================';
const TABLE_RULE = '|------------------------------------|---------|--------------|';

interface SuiteScan {
  suites: string[];
  unrecognized: string[];
}

/** Relative POSIX-style paths, sorted once at the end so the order is deterministic. */
function scanSuites(): SuiteScan {
  const suites: string[] = [];
  const unrecognized: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '__pycache__') continue;
        walk(path.join(dir, entry.name), rel);
      } else if (entry.name.endsWith(SUITE_SUFFIX)) {
        suites.push(rel);
      } else if (TEST_LIKE_RE.test(entry.name)) {
        unrecognized.push(rel);
      }
    }
  };
  walk(__dirname, '');
  return { suites: suites.sort(), unrecognized: unrecognized.sort() };
}

/**
 * Discovery guard: fail loudly instead of running a partial (or empty) battery.
 * A file named like a suite with any other extension would never execute, and
 * zero suites means the scan broke, not that everything passed.
 */
function discoverSuites(): string[] {
  const { suites, unrecognized } = scanSuites();
  if (unrecognized.length > 0) {
    throw new Error(
      `Files named like a suite but not runnable here: ${unrecognized.join(', ')}. Only ${SUITE_SUFFIX} runs.`,
    );
  }
  if (suites.length === 0) throw new Error(`No ${SUITE_SUFFIX} suite found under tests/.`);
  return suites;
}

function userDataBridgeTokenPath(): string {
  const base =
    process.platform === 'win32'
      ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
      : process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Application Support')
        : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'ABDSynths', 'NeuModMakr', '.bridge_token');
}

/** Resolved once per run: env first, then the two token locations. */
function resolveBridgeToken(): string {
  const fromEnv = process.env.ABD_BRIDGE_TOKEN || '';
  if (fromEnv) return fromEnv;
  for (const tokenPath of [userDataBridgeTokenPath(), path.join(__dirname, '..', 'bridge', '.bridge_token')]) {
    if (!fs.existsSync(tokenPath)) continue;
    try {
      const token = fs.readFileSync(tokenPath, 'utf8').trim();
      if (token) return token;
    } catch {
      // An unreadable token file only disables the live bridge checks.
    }
  }
  return '';
}

async function main() {
  const suites = discoverSuites();
  const bridgeToken = resolveBridgeToken();

  console.log(RULE);
  console.log('  ABDNeuModMakr — Master Test Suite Continuous Runner');
  console.log(`${RULE}\n`);
  console.log(`Discovered ${suites.length} suite(s); running all in alphabetical order.`);
  console.log(`Per-suite timeout: ${SUITE_TIMEOUT_MS}ms.`);

  const results: TestResult[] = [];
  for (const file of suites) {
    console.log(`\n>>> [RUNNING] ${file}...`);
    const result = await runSuite(__dirname, file, bridgeToken);
    results.push(result);
    if (result.passed) console.log(`>>> [SUCCESS] ${file} (${result.durationMs}ms)`);
    else {
      const why = result.timedOut ? ` - TIMEOUT after ${SUITE_TIMEOUT_MS}ms` : '';
      console.error(`>>> [FAILED] ${file} (${result.durationMs}ms)${why}`);
      console.error(`    log: ${result.logPath}`);
      if (result.timedOut) console.error(logTail(result.logPath));
    }
  }

  console.log(`\n${RULE}`);
  console.log('                    TEST EXECUTION SUMMARY                      ');
  console.log(RULE);
  console.log('| Suite Name                         | Status  | Duration     |');
  console.log(TABLE_RULE);

  let passedCount = 0;
  let totalDuration = 0;
  for (const r of results) {
    totalDuration += r.durationMs;
    if (r.passed) passedCount++;
    const namePadded = r.file.padEnd(34, ' ');
    const statusPadded = (r.passed ? 'PASS   ' : 'FAIL * ').padEnd(7, ' ');
    console.log(`| ${namePadded} | ${statusPadded} | ${`${r.durationMs}ms`.padStart(12, ' ')} |`);
  }

  console.log(TABLE_RULE);
  console.log(`Total: ${passedCount}/${results.length} passed in ${(totalDuration / 1000).toFixed(2)}s\n`);

  if (passedCount < results.length) {
    const timedOut = results.filter((r) => r.timedOut).map((r) => r.file);
    if (timedOut.length > 0) console.error(`Timed out: ${timedOut.join(', ')}`);
    console.error(`Master test suite failed: ${results.length - passedCount} suite(s) had errors.`);
    process.exit(1);
  }
  console.log('All test suites passed cleanly!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
