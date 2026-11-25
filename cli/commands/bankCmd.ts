// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Bank Command Handler
// Subcommands: build, validate, inspect, extract
// ─────────────────────────────────────────────────────────

import { existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { ParsedCliArgs } from '../args.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';
import { reporter } from '../render/reporter.ts';
import { readFileToExactBuffer, resolveInputFiles, writeOutputFile } from '../intake/fsUtils.ts';
import { buildCanonicalAbdbank } from '../../src/core/abdbank/builder.ts';
import { validateAbdbankBytes } from '../../src/core/abdbank/validator.ts';
import { readAbdbankManifest } from '../../src/core/abdbank/reader.ts';
import { decodeAiff, decodeWav, encodeWavPcm16, transcodeAnyAudioToWavBuffer } from '../../src/core/dsp/WavDecoder.ts';
import type { AbdbankSampleEntry, CanonicalBankBuildOptions } from '../../src/core/abdbank/types.ts';

export async function handleBankCommand(args: ParsedCliArgs): Promise<number> {
  const sub = args.subcommand;
  if (!sub) {
    reporter.error("Missing subcommand for 'bank'. Usage: nmm bank <build|validate|inspect|extract> [options]");
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  switch (sub) {
    case 'build': return handleBankBuild(args);
    case 'validate': return handleBankValidate(args);
    case 'inspect': return handleBankInspect(args);
    case 'extract': return handleBankExtract(args);
    default:
      reporter.error(`Unknown subcommand 'bank ${sub}'. Valid: build, validate, inspect, extract`);
      return EXIT_CODES.INVALID_ARGUMENTS;
  }
}

async function handleBankBuild(args: ParsedCliArgs): Promise<number> {
  const operands = args.positionals.slice(2);
  if (operands.length === 0) {
    reporter.error('Missing input audio files. Usage: nmm bank build <inputs...> --out <file.abdbank>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const allFiles: string[] = [];
  for (const op of operands) {
    allFiles.push(...resolveInputFiles(op));
  }

  if (allFiles.length === 0) {
    reporter.error('No audio files matched the input pattern');
    return EXIT_CODES.IO_ERROR;
  }

  const bankName = (args.options['name'] || args.options['n'] || 'ABD Bank') as string;
  const bankOpts: CanonicalBankBuildOptions = {
    bankName,
    bankId: args.options['id'] as string | undefined,
    author: (args.options['author'] as string) || 'ABDSynths',
    isDrumKit: Boolean(args.options['drum-kit']),
    drumMapMode: args.options['drum-map'] as CanonicalBankBuildOptions['drumMapMode'],
    category: args.options['category'] as string | undefined,
  };

  const samples: AbdbankSampleEntry[] = [];
  reporter.info(`Processing ${allFiles.length} sample files for soundbank...`);

  for (const f of allFiles) {
    const raw = readFileToExactBuffer(f);
    let decoded;
    try {
      decoded = decodeWav(raw);
    } catch {
      try {
        decoded = decodeAiff(raw);
      } catch {
        decoded = decodeWav(await transcodeAnyAudioToWavBuffer(raw, basename(f)));
      }
    }

    samples.push({
      name: basename(f).replace(/\.[^/.]+$/, ''),
      data: new Uint8Array(encodeWavPcm16(decoded.channels, decoded.sampleRate)),
      channels: decoded.channels.length,
      sampleRate: decoded.sampleRate,
    });
  }

  const result = buildCanonicalAbdbank(samples, bankOpts);
  const outPath = (args.options['out'] || args.options['o'] || `${result.bankId}.abdbank`) as string;

  writeOutputFile(outPath, result.zipBytes);

  if (args.json) {
    reporter.json({
      ok: true,
      bankId: result.bankId,
      bankName: result.manifest.bankName,
      outFile: outPath,
      waveCount: result.manifest.wavePool.length,
      bytes: result.zipBytes.byteLength,
    });
    return EXIT_CODES.SUCCESS;
  }

  reporter.ok(
    `Built canonical soundbank '${result.manifest.bankName}' (${result.manifest.wavePool.length} waves, ${Math.round(result.zipBytes.byteLength / 1024)} KB) -> ${outPath}`
  );

  return EXIT_CODES.SUCCESS;
}

async function handleBankValidate(args: ParsedCliArgs): Promise<number> {
  const file = args.positionals[2];
  if (!file) {
    reporter.error('Missing target soundbank file. Usage: nmm bank validate <file.abdbank>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  if (!existsSync(file)) {
    reporter.error(`File not found: '${file}'`);
    return EXIT_CODES.IO_ERROR;
  }

  const raw = readFileToExactBuffer(file);
  const report = await validateAbdbankBytes(new Uint8Array(raw));

  if (args.json) {
    reporter.json(report);
    return report.ok ? EXIT_CODES.SUCCESS : EXIT_CODES.VALIDATION_FAILED;
  }

  reporter.header(`Validation Report: ${basename(file)}`);
  if (report.ok) {
    reporter.ok(`Soundbank conforms 100% to Canonical v1.0.0 (${report.stats.wavePoolCount} waves, ${report.stats.tonesCount} tones, ${report.stats.drumKitsCount} drums, ${report.stats.totalZipBytes} bytes)`);
    return EXIT_CODES.SUCCESS;
  }

  reporter.error(`Validation failed with ${report.errors.length} error(s):`);
  report.errors.forEach((err) => console.log(`  - ${err}`));
  return EXIT_CODES.VALIDATION_FAILED;
}

async function handleBankInspect(args: ParsedCliArgs): Promise<number> {
  const file = args.positionals[2];
  if (!file) {
    reporter.error('Missing soundbank file. Usage: nmm bank inspect <file.abdbank>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }
  const inspectArgs: ParsedCliArgs = {
    ...args,
    positionals: ['inspect', file],
  };
  const { handleInspectCommand } = await import('./inspectCmd.ts');
  return handleInspectCommand(inspectArgs);
}

async function handleBankExtract(args: ParsedCliArgs): Promise<number> {
  const file = args.positionals[2];
  if (!file) {
    reporter.error('Missing soundbank file. Usage: nmm bank extract <file.abdbank> --out <dir>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const outDir = (args.options['out'] || args.options['o'] || './extracted') as string;
  mkdirSync(outDir, { recursive: true });

  const raw = readFileToExactBuffer(file);
  const { manifest, entries } = await readAbdbankManifest(new Uint8Array(raw));

  for (const entry of entries) {
    const dest = join(outDir, entry.path);
    writeOutputFile(dest, entry.data);
  }

  reporter.ok(`Extracted ${entries.length} entries from '${manifest.bankName}' into ${outDir}`);
  return EXIT_CODES.SUCCESS;
}
