// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI Test Suite — Convert, Bank & Batch Part
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanCliTestDir, createTestSampleWav, makeCliTestDir } from './kit.ts';
import { handleConvertCommand } from '../../../cli/commands/convertCmd.ts';
import { handleBankCommand } from '../../../cli/commands/bankCmd.ts';
import { handleBatchCommand } from '../../../cli/commands/batchCmd.ts';
import { handleAiCommand } from '../../../cli/commands/aiCmd.ts';
import { parseCliArgs } from '../../../cli/args.ts';
import { EXIT_CODES } from '../../../cli/schema/exitCodes.ts';
import { validateAbdbankBytes } from '../../../src/core/abdbank/validator.ts';
import { isAkaiDiskImage } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/AkaiDiskFormat.ts';
import { parseUniversalSampler } from '../../../vendor/@abdsynths/shared/Code/SamplerFormats/rawSamplerParsers.ts';

export async function runConvertAndBankTests(): Promise<void> {
  const tmp = makeCliTestDir();

  try {
    const wavPath = createTestSampleWav(tmp, 'kick.wav', 36, 0.2);
    const bankOutPath = join(tmp, 'kick_bank.abdbank');

    // 1. Test convert WAV -> .abdbank with DSP conditioning
    const convertArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'convert',
      wavPath,
      '--to',
      'abdbank',
      '--out',
      bankOutPath,
      '--auto-loop',
      '--normalize',
    ]);
    const convertCode = await handleConvertCommand(convertArgs);
    assert.equal(convertCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(bankOutPath));

    // 2. Validate the converted .abdbank
    const bankRaw = readFileSync(bankOutPath);
    const valRes = await validateAbdbankBytes(new Uint8Array(bankRaw));
    assert.equal(valRes.ok, true, `Validation failed: ${valRes.errors.join('; ')}`);

    // 3. Test convert WAV -> sfz.zip
    const sfzOutPath = join(tmp, 'kick.sfz.zip');
    const convertSfzArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'convert',
      wavPath,
      '--to',
      'sfz',
      '--out',
      sfzOutPath,
    ]);
    const sfzCode = await handleConvertCommand(convertSfzArgs);
    assert.equal(sfzCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(sfzOutPath));

    // 4. Test Resynator 1 (Hartmann Neuron classic model) & Resynator 2 (Time Capsule)
    const modelOutPath = join(tmp, 'kick.model.zip');
    const convertModelCode = await handleConvertCommand(parseCliArgs([
      'node', 'nmm.mjs', 'convert', wavPath, '--to', 'model', '--out', modelOutPath,
    ]));
    assert.equal(convertModelCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(modelOutPath));

    const capsuleOutPath = join(tmp, 'kick.nmpack');
    const convertCapsuleCode = await handleConvertCommand(parseCliArgs([
      'node', 'nmm.mjs', 'convert', modelOutPath, '--to', 'capsule', '--out', capsuleOutPath,
    ]));
    assert.equal(convertCapsuleCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(capsuleOutPath));

    // 5. Test bank build subcommand
    const builtBankPath = join(tmp, 'built_bank.abdbank');
    const bankBuildArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'bank',
      'build',
      wavPath,
      '--out',
      builtBankPath,
      '--name',
      'Built Soundbank',
      '--category',
      '8',
    ]);
    const buildCode = await handleBankCommand(bankBuildArgs);
    assert.equal(buildCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(builtBankPath));

    // 6. Test bank validate subcommand
    const bankValArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'bank',
      'validate',
      builtBankPath,
    ]);
    const valCode = await handleBankCommand(bankValArgs);
    assert.equal(valCode, EXIT_CODES.SUCCESS);

    // 7. Test bank extract subcommand
    const extractDir = join(tmp, 'extracted');
    const bankExtArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'bank',
      'extract',
      builtBankPath,
      '--out',
      extractDir,
    ]);
    const extCode = await handleBankCommand(bankExtArgs);
    assert.equal(extCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(join(extractDir, 'manifest.json')));

    // 8. Test batch convert
    const batchOutDir = join(tmp, 'batch_out');
    const batchArgs = parseCliArgs([
      'node',
      'nmm.mjs',
      'batch',
      wavPath,
      '--to',
      'abdbank',
      '--out-dir',
      batchOutDir,
    ]);
    const batchCode = await handleBatchCommand(batchArgs);
    assert.equal(batchCode, EXIT_CODES.SUCCESS);
    assert.ok(existsSync(join(batchOutDir, 'kick.abdbank')));

    // 9. Test AI status command (offline fallback gracefully handled)
    const aiArgs = parseCliArgs(['node', 'nmm.mjs', 'ai', 'status', '--json']);
    const aiCode = await handleAiCommand(aiArgs);
    assert.ok(aiCode === EXIT_CODES.SUCCESS || aiCode === EXIT_CODES.OPERATION_FAILED);

    // 10. Test E-mu .exb with E5S1 chunks and anti-Akai false positive
    const exbPath = join(tmp, 'test_hiphop.exb');
    const exbBuf = new Uint8Array(1024);
    exbBuf.set([0x46, 0x4f, 0x52, 0x4d]); // 'FORM'
    new DataView(exbBuf.buffer).setUint32(4, 1016, false);
    exbBuf.set([0x45, 0x35, 0x42, 0x30], 8); // 'E5B0'
    exbBuf[424] = 0x50; // 'P'
    exbBuf[1048] = 0x53; // 'S'
    exbBuf.set([0x45, 0x35, 0x53, 0x31], 12); // 'E5S1'
    new DataView(exbBuf.buffer).setUint32(16, 400, false);
    new DataView(exbBuf.buffer).setUint16(20, 1, false);
    const sName = 'Kick_C1';
    for (let i = 0; i < sName.length; i++) exbBuf[26 + i * 2] = sName.charCodeAt(i);
    new DataView(exbBuf.buffer).setUint32(98, 100, true);
    new DataView(exbBuf.buffer).setUint32(126, 44100, true);
    assert.equal(isAkaiDiskImage(exbBuf), false);
    writeFileSync(exbPath, exbBuf);
    const parsedExb = await parseUniversalSampler('test_hiphop.exb', exbBuf.buffer);
    assert.equal(parsedExb.format, 'emu_disk');
    assert.ok(parsedExb.regions.length > 0);
  } finally {
    cleanCliTestDir(tmp);
  }
}
