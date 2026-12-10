// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI Test Suite — Encrypted .sfpack passwords
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanCliTestDir, makeCliTestDir } from './kit.ts';
import { handleInspectCommand } from '../../../cli/commands/inspectCmd.ts';
import { handleConvertCommand } from '../../../cli/commands/convertCmd.ts';
import { parseCliArgs } from '../../../cli/args.ts';
import { EXIT_CODES } from '../../../cli/schema/exitCodes.ts';

const FIXTURE = 'tests/fixtures/sfpack/t_ramp_enc.sfpack';
const PASSWORD = 'Mu\u00f1oz-\u00ff-2026-clave';

async function captureErrors<T>(task: () => Promise<T>): Promise<{ value: T; errors: string[] }> {
  const original = console.error;
  const errors: string[] = [];
  console.error = (...parts: unknown[]) => {
    errors.push(parts.map((part) => String(part)).join(' '));
  };
  try {
    return { value: await task(), errors };
  } finally {
    console.error = original;
  }
}

export async function runSfpackPasswordTests(): Promise<void> {
  assert.ok(existsSync(FIXTURE), `missing encrypted fixture: ${FIXTURE}`);
  const tmp = makeCliTestDir('nmm_sfpack_');
  try {
    const inspectArgs = (extra: string[]) =>
      parseCliArgs(['node', 'nmm', 'inspect', FIXTURE, '--json', ...extra]);

    // 1. Missing password: clear message, invalid arguments.
    const missing = await captureErrors(() => handleInspectCommand(inspectArgs([])));
    assert.equal(missing.value, EXIT_CODES.INVALID_ARGUMENTS);
    assert.ok(missing.errors.some((m) => m.includes('encrypted .sfpack') && m.includes('--password-file')));

    // 2. Inline password opens the archive.
    assert.equal(await handleInspectCommand(inspectArgs(['--password', PASSWORD])), EXIT_CODES.SUCCESS);

    // 3. Password file with the editor's trailing newline opens it too.
    const pwFile = join(tmp, 'password.txt');
    writeFileSync(pwFile, `${PASSWORD}\r\n`, 'utf8');
    assert.equal(await handleInspectCommand(inspectArgs(['--password-file', pwFile])), EXIT_CODES.SUCCESS);

    // 4. Both flags is a usage error.
    const both = await captureErrors(() =>
      handleInspectCommand(inspectArgs(['--password', PASSWORD, '--password-file', pwFile]))
    );
    assert.equal(both.value, EXIT_CODES.INVALID_ARGUMENTS);
    assert.ok(both.errors.some((m) => m.includes('either --password or --password-file')));

    const outFile = join(tmp, 'from_encrypted.abdbank');
    const convertArgs = (extra: string[]) =>
      parseCliArgs(['node', 'nmm', 'convert', FIXTURE, '--to', 'abdbank', '--out', outFile, '--quiet', ...extra]);

    // 5. Convert rejects a missing password before exporting.
    const convertMissing = await captureErrors(() => handleConvertCommand(convertArgs([])));
    assert.equal(convertMissing.value, EXIT_CODES.INVALID_ARGUMENTS);
    assert.ok(convertMissing.errors.some((m) => m.includes('encrypted .sfpack')));

    // 6. Convert reports a wrong password as a validation failure.
    const wrong = await captureErrors(() => handleConvertCommand(convertArgs(['--password', 'not-the-password'])));
    assert.equal(wrong.value, EXIT_CODES.VALIDATION_FAILED);
    assert.ok(wrong.errors.some((m) => m.includes('Wrong password')));

    // 7. Convert unlocks with the password file and writes its output.
    assert.equal(await handleConvertCommand(convertArgs(['--password-file', pwFile])), EXIT_CODES.SUCCESS);
    assert.ok(existsSync(outFile), 'encrypted conversion must write its output');

    // 8. An empty password file fails before decoding.
    const emptyFile = join(tmp, 'empty.txt');
    writeFileSync(emptyFile, '\n', 'utf8');
    const empty = await captureErrors(() => handleInspectCommand(inspectArgs(['--password-file', emptyFile])));
    assert.equal(empty.value, EXIT_CODES.INVALID_ARGUMENTS);
    assert.ok(empty.errors.some((m) => m.includes('is empty')));

    console.log('  [OK] 3. Encrypted .sfpack: --password/--password-file in inspect and convert');
  } finally {
    cleanCliTestDir(tmp);
  }
}
