// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — AI Companion Command Handler
// ─────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { ParsedCliArgs } from '../args.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';
import { reporter } from '../render/reporter.ts';
import {
  checkBridgeStatus,
  enhanceAudioViaBridge,
  separateStemsViaBridge,
  DEFAULT_BRIDGE_URL,
} from '../ai/bridgeConnector.ts';

export async function handleAiCommand(args: ParsedCliArgs): Promise<number> {
  const subcmd = (args.positionals[1] || 'status').toLowerCase();
  const url = (args.options['url'] as string) || DEFAULT_BRIDGE_URL;
  const token = args.options['token'] as string | undefined;

  switch (subcmd) {
    case 'status':
      return await handleAiStatus(args, url, token);
    case 'enhance':
      return await handleAiEnhance(args, url, token);
    case 'stems':
      return await handleAiStems(args, url, token);
    default:
      reporter.error(`Unknown AI subcommand: '${subcmd}'. Available: status, enhance, stems`);
      return EXIT_CODES.INVALID_ARGUMENTS;
  }
}

async function handleAiStatus(args: ParsedCliArgs, url: string, token?: string): Promise<number> {
  const rep = await checkBridgeStatus(url, token);

  if (args.json) {
    reporter.json(rep);
    return rep.connected ? EXIT_CODES.SUCCESS : EXIT_CODES.OPERATION_FAILED;
  }

  reporter.blank();
  reporter.info('ABDNeuModMakr Local AI Companion Bridge');
  reporter.divider();
  reporter.table(['Property', 'Value'], [
    ['Bridge URL', rep.url],
    ['Status', rep.connected ? 'ONLINE' : 'OFFLINE'],
    ['Device / Accelerator', rep.device],
    ['GPU Acceleration', rep.gpu ? 'Enabled (CUDA)' : 'Disabled (CPU)'],
    ['Python Runtime', rep.python],
    ['VRAM Memory', rep.vramTotalMb ? `${rep.vramAllocatedMb || 0} MB / ${rep.vramTotalMb} MB` : 'N/A'],
    ['Active Engines', rep.capabilities.length > 0 ? rep.capabilities.join(', ') : 'None'],
  ]);

  if (!rep.connected) {
    reporter.blank();
    reporter.warn('Local Companion Bridge is currently offline.');
    reporter.info('To start it locally: run `bridge/run_bridge.bat` or `python bridge/server.py`');
  }

  return rep.connected ? EXIT_CODES.SUCCESS : EXIT_CODES.OPERATION_FAILED;
}

async function handleAiEnhance(args: ParsedCliArgs, url: string, token?: string): Promise<number> {
  const file = args.positionals[2];
  if (!file) {
    reporter.error('Missing input audio file. Usage: nmm ai enhance <input.wav> [--out <output.wav>]');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }
  if (!existsSync(file)) {
    reporter.error(`Input file not found: '${file}'`);
    return EXIT_CODES.IO_ERROR;
  }

  const targetSr = typeof args.options['target-sr'] === 'number' ? args.options['target-sr'] : 96000;
  reporter.info(`Sending ${basename(file)} to AI Companion for 24/${targetSr / 1000}k master enhancement...`);

  const startTime = Date.now();
  try {
    const raw = readFileSync(file);
    const outBytes = await enhanceAudioViaBridge(new Uint8Array(raw), url, token, targetSr);
    const outPath = (args.options['out'] as string) || join(dirname(file), `${basename(file, '.wav')}_96k.wav`);
    writeFileSync(outPath, outBytes);

    const elapsed = Date.now() - startTime;
    reporter.ok(`Enhanced audio saved to ${basename(outPath)} (${Math.round(outBytes.byteLength / 1024)} KB) in ${elapsed}ms`);
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    reporter.error(`AI Enhancement error: ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_CODES.OPERATION_FAILED;
  }
}

async function handleAiStems(args: ParsedCliArgs, url: string, token?: string): Promise<number> {
  const file = args.positionals[2];
  if (!file) {
    reporter.error('Missing input audio file. Usage: nmm ai stems <input.wav> [--out <output_dir>]');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }
  if (!existsSync(file)) {
    reporter.error(`Input file not found: '${file}'`);
    return EXIT_CODES.IO_ERROR;
  }

  reporter.info(`Sending ${basename(file)} to AI Companion for HTDemucs stem separation...`);
  const startTime = Date.now();

  try {
    const raw = readFileSync(file);
    const stems = await separateStemsViaBridge(new Uint8Array(raw), url, token);
    const outDir = (args.options['out'] as string) || join(dirname(file), `${basename(file, '.wav')}_stems`);
    if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

    for (const [stemName, stemBytes] of Object.entries(stems)) {
      const stemFile = join(outDir, `${stemName}.wav`);
      writeFileSync(stemFile, stemBytes);
      reporter.ok(`Wrote stem: ${stemName}.wav (${Math.round(stemBytes.byteLength / 1024)} KB)`);
    }

    const elapsed = Date.now() - startTime;
    reporter.ok(`Stem separation finished in ${elapsed}ms -> ${outDir}`);
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    reporter.error(`AI Stem Separation error: ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_CODES.OPERATION_FAILED;
  }
}
