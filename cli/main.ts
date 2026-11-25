// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Main Entrypoint
// ─────────────────────────────────────────────────────────

import { parseCliArgs } from './args.ts';
import { dispatchCommand } from './dispatcher.ts';
import { renderCommandHelp, renderGlobalHelp } from './render/help.ts';
import { COMMAND_REGISTRY } from './schema/commandRegistry.ts';
import { FORMAT_CATALOG } from './schema/formatCatalog.ts';
import { EXIT_CODES } from './schema/exitCodes.ts';
import { runMcpStdioLoop } from './mcp/mcpServer.ts';

export const CLI_VERSION = '1.2.0';

export async function runCli(argv: string[] = process.argv): Promise<number> {
  const parsed = parseCliArgs(argv);

  if (parsed.options['mcp'] || parsed.command === 'mcp') {
    return await runMcpStdioLoop();
  }

  if (parsed.version) {
    console.log(`nmm v${CLI_VERSION}`);
    return EXIT_CODES.SUCCESS;
  }

  if (parsed.schema) {
    console.log(
      JSON.stringify(
        {
          name: 'nmm',
          version: CLI_VERSION,
          commands: COMMAND_REGISTRY,
          formats: FORMAT_CATALOG,
        },
        null,
        2
      )
    );
    return EXIT_CODES.SUCCESS;
  }

  if (parsed.help) {
    if (parsed.command) {
      console.log(renderCommandHelp(parsed.command));
    } else {
      console.log(renderGlobalHelp(CLI_VERSION));
    }
    return EXIT_CODES.SUCCESS;
  }

  if (!parsed.command) {
    console.log(renderGlobalHelp(CLI_VERSION));
    return EXIT_CODES.SUCCESS;
  }

  return dispatchCommand(parsed);
}

// Direct invocation guard
if (typeof process !== 'undefined' && process.argv && process.argv[1]) {
  const invokedPath = process.argv[1].replace(/\\/g, '/');
  if (
    invokedPath.endsWith('cli/main.ts') ||
    invokedPath.endsWith('cli/main.js') ||
    invokedPath.endsWith('bin/nmm.mjs') ||
    invokedPath.endsWith('dist-cli/nmm.bundle.mjs') ||
    invokedPath.endsWith('nmm.bundle.mjs')
  ) {
    runCli().then((code) => {
      process.exit(code);
    }).catch((err) => {
      console.error((err as Error).message || String(err));
      process.exit(EXIT_CODES.GENERAL_ERROR);
    });
  }
}
