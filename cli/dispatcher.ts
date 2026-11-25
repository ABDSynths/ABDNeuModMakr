// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Command Dispatcher
// ─────────────────────────────────────────────────────────

import type { ParsedCliArgs } from './args.ts';
import { EXIT_CODES } from './schema/exitCodes.ts';
import { handleFormatsCommand } from './commands/formatsCmd.ts';
import { handleInspectCommand } from './commands/inspectCmd.ts';
import { handleConvertCommand } from './commands/convertCmd.ts';
import { handleBankCommand } from './commands/bankCmd.ts';
import { handleBatchCommand } from './commands/batchCmd.ts';
import { handleAiCommand } from './commands/aiCmd.ts';
import { reporter } from './render/reporter.ts';

export type CommandHandler = (args: ParsedCliArgs) => Promise<number>;

const HANDLERS: Record<string, CommandHandler> = {
  formats: handleFormatsCommand,
  inspect: handleInspectCommand,
  convert: handleConvertCommand,
  bank: handleBankCommand,
  batch: handleBatchCommand,
  ai: handleAiCommand,
};

export function registerCommandHandler(name: string, handler: CommandHandler): void {
  HANDLERS[name.toLowerCase()] = handler;
}

export async function dispatchCommand(args: ParsedCliArgs): Promise<number> {
  const cmd = args.command;
  if (!cmd) {
    reporter.error('No command specified. Run with --help for usage.');
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  const handler = HANDLERS[cmd];
  if (!handler) {
    reporter.error(`Unknown command '${cmd}'. Run with --help for available commands.`);
    return EXIT_CODES.INVALID_ARGUMENTS;
  }

  try {
    return await handler(args);
  } catch (err) {
    reporter.error((err as Error).message || String(err));
    return EXIT_CODES.GENERAL_ERROR;
  }
}
