// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI Test Suite — Args & Schema Part
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { parseCliArgs } from '../../../cli/args.ts';
import { COMMAND_REGISTRY, findCommandSpec } from '../../../cli/schema/commandRegistry.ts';
import { FORMAT_CATALOG, findFormatEntry } from '../../../cli/schema/formatCatalog.ts';
import { EXIT_CODES } from '../../../cli/schema/exitCodes.ts';
import { renderCommandHelp, renderGlobalHelp } from '../../../cli/render/help.ts';
import { dispatchMcpJsonRpc } from '../../../cli/mcp/mcpDispatcher.ts';

export async function runArgsAndSchemaTests(): Promise<void> {
  // 1. Argument parsing
  const argv = ['node', 'nmm.mjs', 'convert', 'input.wav', '--to', 'abdbank', '--out=out.abdbank', '--auto-loop', '-j'];
  const parsed = parseCliArgs(argv);

  assert.equal(parsed.command, 'convert');
  assert.equal(parsed.positionals[1], 'input.wav');
  assert.equal(parsed.options['to'], 'abdbank');
  assert.equal(parsed.options['out'], 'out.abdbank');
  assert.equal(parsed.options['auto-loop'], true);
  assert.equal(parsed.json, true);

  // 2. Global flags
  const helpParsed = parseCliArgs(['node', 'nmm.mjs', '--help']);
  assert.equal(helpParsed.help, true);

  const versionParsed = parseCliArgs(['node', 'nmm.mjs', '--version']);
  assert.equal(versionParsed.version, true);

  const schemaParsed = parseCliArgs(['node', 'nmm.mjs', '--schema']);
  assert.equal(schemaParsed.schema, true);

  // 3. Command registry & subcommands
  assert.ok(COMMAND_REGISTRY.length >= 6);
  const bankSpec = findCommandSpec('bank');
  assert.ok(bankSpec);
  assert.deepEqual(bankSpec.subcommands, ['build', 'validate', 'inspect', 'extract']);

  const aiSpec = findCommandSpec('ai');
  assert.ok(aiSpec);
  assert.deepEqual(aiSpec.subcommands, ['status', 'enhance', 'stems']);

  const mcpSpec = findCommandSpec('mcp');
  assert.ok(mcpSpec);

  const mcpParsed = parseCliArgs(['node', 'nmm.mjs', '--mcp']);
  assert.equal(mcpParsed.options['mcp'], true);

  // 3b. Native MCP JSON-RPC protocol test
  const initResp = await dispatchMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.ok(initResp && initResp.result);
  const toolsResp = await dispatchMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.ok(toolsResp && toolsResp.result);

  const convertSpec = findCommandSpec('convert');
  assert.ok(convertSpec);
  assert.ok(convertSpec.options.some((o) => o.name === 'to' && o.required));

  // 4. Format catalog
  assert.ok(FORMAT_CATALOG.length >= 35);
  const abdbankFmt = findFormatEntry('abdbank');
  assert.ok(abdbankFmt);
  assert.equal(abdbankFmt.intakeSupported, true);
  assert.equal(abdbankFmt.exportSupported, true);

  const sfzFmt = findFormatEntry('.sfz');
  assert.ok(sfzFmt);
  assert.equal(sfzFmt.id, 'sfz');

  // 5. Help text rendering (zero emojis, clean ASCII)
  const globalHelp = renderGlobalHelp('1.2.0');
  assert.ok(globalHelp.includes('ABDNeuModMakr'));
  assert.ok(globalHelp.includes('CORE COMMANDS:'));
  assert.ok(!/[\u{1F300}-\u{1F9FF}]/u.test(globalHelp), 'Help text must not contain emojis');

  const cmdHelp = renderCommandHelp('convert');
  assert.ok(cmdHelp.includes('COMMAND: convert'));
  assert.ok(cmdHelp.includes('--to'));

  // 6. Exit codes contract
  assert.equal(EXIT_CODES.SUCCESS, 0);
  assert.equal(EXIT_CODES.GENERAL_ERROR, 1);
  assert.equal(EXIT_CODES.INVALID_ARGUMENTS, 2);
  assert.equal(EXIT_CODES.IO_ERROR, 3);
  assert.equal(EXIT_CODES.UNSUPPORTED_FORMAT, 4);
  assert.equal(EXIT_CODES.VALIDATION_FAILED, 5);
  assert.equal(EXIT_CODES.SECURITY_ERROR, 6);
  assert.equal(EXIT_CODES.OPERATION_FAILED, 7);
}
