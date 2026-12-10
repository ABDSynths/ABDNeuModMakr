// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Convert Command Handler
// ─────────────────────────────────────────────────────────

import { existsSync, lstatSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { ParsedCliArgs } from '../args.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';
import { reporter } from '../render/reporter.ts';
import { loadSamplerInput } from '../intake/loadInput.ts';
import { describeSfPackPasswordError, resolveSfPackPassword } from '../intake/sfpackPassword.ts';
import { exportPresetToTarget, type ExportPresetOptions } from '../export/writeTargets.ts';
import { writeOutputFile } from '../intake/fsUtils.ts';
import { findFormatEntry } from '../schema/formatCatalog.ts';
import type { DspConditioningOptions } from '../intake/dspConditioning.ts';
import { loadAkpProgramForConversion } from '../export/akaiS56AkpSource.ts';
import { loadAkaiS950ProgramForConversion } from '../export/akaiS950DiskSource.ts';
import { loadAkaiS3KProgramForConversion } from '../export/akaiS3KDiskSource.ts';
import { loadAkaiZ48ProgramForConversion } from '../export/akaiZ48DiskSource.ts';

export async function handleConvertCommand(args: ParsedCliArgs): Promise<number> {
  const file = args.positionals[1];
  if (!file) {
    reporter.error('Missing input file. Usage: nmm convert <input> --to <format> [options]');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const toFormat = (args.options['to'] || args.options['t']) as string | undefined;
  if (!toFormat) {
    reporter.error("Missing required '--to' format parameter. Example: --to abdbank");
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const formatEntry = findFormatEntry(toFormat);
  if (!formatEntry || !formatEntry.exportSupported) {
    reporter.error(`Target format '${toFormat}' is not supported for export. Run 'nmm formats --export' to see available targets.`);
    return EXIT_CODES.UNSUPPORTED_FORMAT;
  }

  if (!existsSync(file)) {
    reporter.error(`Input file not found: '${file}'`);
    return EXIT_CODES.IO_ERROR;
  }

  const startTime = Date.now();
  const programIdx = typeof args.options['program'] === 'number' ? args.options['program'] : 0;

  const dspOptions: DspConditioningOptions = {
    autoLoop: Boolean(args.options['auto-loop']),
    autoSlice: args.options['auto-slice'] as string | number | undefined,
    detectPitch: Boolean(args.options['detect-pitch']),
    trimSilence: Boolean(args.options['trim-silence']),
    dcBlock: Boolean(args.options['dc-block']),
    normalize: Boolean(args.options['normalize']),
  };

  const passwordRes = resolveSfPackPassword(args.options);
  if (!passwordRes.ok) {
    reporter.error(passwordRes.message);
    return passwordRes.exitCode;
  }

  if (!args.options['quiet']) {
    reporter.info(`Loading intake file: ${basename(file)}...`);
  }

  let preset: Awaited<ReturnType<typeof loadSamplerInput>>;
  try {
    preset = await loadSamplerInput(file, programIdx, dspOptions, passwordRes.password);
  } catch (error) {
    const passwordError = describeSfPackPasswordError(file, error);
    if (!passwordError) throw error;
    reporter.error(passwordError.message);
    return passwordError.exitCode;
  }

  const isAbdbank = toFormat.toLowerCase() === 'abdbank';
  const akaiProgram = isAbdbank ? await loadAkpProgramForConversion(file) : undefined;
  const akaiS950Program = isAbdbank ? await loadAkaiS950ProgramForConversion(file) : undefined;
  // La deteccion de S3K es excluyente: una imagen S950 no debe convertirse dos veces.
  const akaiS3KProgram = isAbdbank && !akaiS950Program
    ? await loadAkaiS3KProgramForConversion(file)
    : undefined;
  // Un descriptor `.z48.json` es data-only: nunca se confunde con una imagen S950/S3K.
  const akaiZ48Program = isAbdbank && !akaiS950Program && !akaiS3KProgram
    ? await loadAkaiZ48ProgramForConversion(file)
    : undefined;

  const exportOpts: ExportPresetOptions = {
    author: (args.options['author'] as string) || preset.author,
    bankName: (args.options['bank-name'] as string) || preset.presetName,
    isDrumKit: Boolean(args.options['drum-kit']),
    category: args.options['category'] as string | undefined,
    akaiProgram,
    akaiS950Program,
    akaiS3KProgram,
    akaiZ48Program,
  };

  const exportRes = await exportPresetToTarget(preset, toFormat, exportOpts);

  let destPath: string;
  const rawOut = (args.options['out'] || args.options['o']) as string | undefined;

  if (rawOut) {
    if (existsSync(rawOut) && lstatSync(rawOut).isDirectory()) {
      destPath = join(rawOut, exportRes.filename);
    } else {
      destPath = rawOut;
    }
  } else {
    destPath = join(dirname(file), exportRes.filename);
  }

  writeOutputFile(destPath, exportRes.data);
  const elapsedMs = Date.now() - startTime;

  if (args.json) {
    reporter.json({
      ok: true,
      inputFile: file,
      outputFile: destPath,
      targetFormat: exportRes.format,
      bytesWritten: exportRes.data.byteLength,
      regionsCount: preset.regions.length,
      elapsedMs,
    });
    return EXIT_CODES.SUCCESS;
  }

  reporter.ok(
    `Converted ${basename(file)} -> ${exportRes.filename} (${Math.round(exportRes.data.byteLength / 1024)} KB) in ${elapsedMs}ms`
  );

  return EXIT_CODES.SUCCESS;
}
