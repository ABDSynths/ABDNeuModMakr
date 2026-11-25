// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Batch Command Handler
// ─────────────────────────────────────────────────────────

import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cpus } from 'node:os';
import type { ParsedCliArgs } from '../args.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';
import { reporter } from '../render/reporter.ts';
import { resolveInputFiles, writeOutputFile } from '../intake/fsUtils.ts';
import { loadSamplerInput } from '../intake/loadInput.ts';
import { exportPresetToTarget } from '../export/writeTargets.ts';
import { findFormatEntry } from '../schema/formatCatalog.ts';
import type { DspConditioningOptions } from '../intake/dspConditioning.ts';

export async function handleBatchCommand(args: ParsedCliArgs): Promise<number> {
  const inputPattern = args.positionals[1];
  if (!inputPattern) {
    reporter.error('Missing input path or pattern. Usage: nmm batch <pattern> --to <format> --out-dir <dir>');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const toFormat = (args.options['to'] || args.options['t']) as string | undefined;
  if (!toFormat) {
    reporter.error("Missing required '--to' parameter. Example: --to abdbank");
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const outDir = (args.options['out-dir'] || args.options['o']) as string | undefined;
  if (!outDir) {
    reporter.error("Missing required '--out-dir' destination directory.");
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const formatEntry = findFormatEntry(toFormat);
  if (!formatEntry || !formatEntry.exportSupported) {
    reporter.error(`Format '${toFormat}' is not supported for export.`);
    return EXIT_CODES.UNSUPPORTED_FORMAT;
  }

  const files = resolveInputFiles(inputPattern);
  if (files.length === 0) {
    reporter.error(`No files matched input pattern: '${inputPattern}'`);
    return EXIT_CODES.IO_ERROR;
  }

  mkdirSync(outDir, { recursive: true });

  const numCores = cpus().length;
  const concurrency = typeof args.options['concurrency'] === 'number'
    ? Math.max(1, args.options['concurrency'])
    : Math.max(1, Math.min(8, numCores - 1));

  const stopOnError = Boolean(args.options['stop-on-error']);
  const dspOptions: DspConditioningOptions = {
    autoLoop: Boolean(args.options['auto-loop']),
    detectPitch: Boolean(args.options['detect-pitch']),
    normalize: Boolean(args.options['normalize']),
    dcBlock: Boolean(args.options['dc-block']),
    trimSilence: Boolean(args.options['trim-silence']),
  };

  reporter.header(`Batch Conversion: ${files.length} files -> ${toFormat}`);
  console.log(`Target Directory: ${outDir}`);
  console.log(`Parallel Workers: ${concurrency}\n`);

  const startTime = Date.now();
  let succeeded = 0;
  let failed = 0;
  const failureDetails: Array<{ file: string; error: string }> = [];

  let nextIdx = 0;
  const runWorker = async (): Promise<void> => {
    while (nextIdx < files.length) {
      const idx = nextIdx++;
      const file = files[idx];
      const name = basename(file);

      try {
        const preset = await loadSamplerInput(file, 0, dspOptions);
        const exportRes = await exportPresetToTarget(preset, toFormat);
        const dest = join(outDir, exportRes.filename);
        writeOutputFile(dest, exportRes.data);
        succeeded++;
        reporter.ok(`[${idx + 1}/${files.length}] ${name} -> ${exportRes.filename}`);
      } catch (err) {
        failed++;
        const errMsg = (err as Error).message || String(err);
        failureDetails.push({ file: name, error: errMsg });
        reporter.error(`[${idx + 1}/${files.length}] FAILED ${name}: ${errMsg}`);
        if (stopOnError) {
          throw err;
        }
      }
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => runWorker());
  try {
    await Promise.all(workers);
  } catch {
    // Stopped on error
  }

  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);

  if (args.json) {
    reporter.json({
      total: files.length,
      succeeded,
      failed,
      elapsedSec: parseFloat(elapsedSec),
      failures: failureDetails,
    });
    return failed > 0 ? EXIT_CODES.GENERAL_ERROR : EXIT_CODES.SUCCESS;
  }

  reporter.header('Batch Conversion Summary');
  console.log(`Total Processed:  ${files.length}`);
  console.log(`Succeeded:        ${succeeded}`);
  console.log(`Failed:           ${failed}`);
  console.log(`Elapsed Time:     ${elapsedSec}s\n`);

  return failed > 0 ? EXIT_CODES.GENERAL_ERROR : EXIT_CODES.SUCCESS;
}
