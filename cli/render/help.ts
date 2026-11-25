// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Help Text Generator
// ─────────────────────────────────────────────────────────

import { colors } from './ansi.ts';
import { COMMAND_REGISTRY, findCommandSpec } from '../schema/commandRegistry.ts';

export function renderGlobalHelp(version: string): string {
  const lines: string[] = [
    `${colors.bold('ABDNeuModMakr')} (nmm) v${version}`,
    `${colors.dim('Universal Sampler & Audio Format Converter — 50+ Formats & .abdbank Engine')}`,
    '',
    colors.bold('USAGE:'),
    '  nmm <command> [options] [arguments]',
    '  nmm [options]',
    '',
    colors.bold('CORE COMMANDS:'),
  ];

  for (const cmd of COMMAND_REGISTRY) {
    const padded = cmd.name.padEnd(12, ' ');
    lines.push(`  ${colors.cyan(padded)} ${cmd.summary}`);
  }

  lines.push('');
  lines.push(colors.bold('GLOBAL FLAGS:'));
  lines.push(`  ${colors.yellow('--help, -h'.padEnd(16, ' '))} Show help for command or program`);
  lines.push(`  ${colors.yellow('--version, -V'.padEnd(16, ' '))} Print program version`);
  lines.push(`  ${colors.yellow('--json, -j'.padEnd(16, ' '))} Emit machine-readable JSON output`);
  lines.push(`  ${colors.yellow('--schema'.padEnd(16, ' '))} Dump declarative CLI schema JSON`);
  lines.push('');
  lines.push(colors.bold('EXAMPLES:'));
  lines.push('  nmm formats');
  lines.push('  nmm inspect soundfont.sf2');
  lines.push('  nmm convert patch.sfz --to abdbank --out ./patch.abdbank');
  lines.push('  nmm bank build ./samples/*.wav --out factory.abdbank --category 7');
  lines.push('  nmm batch "./vintage/**/*.nki" --to dspreset --out-dir ./converted/');
  lines.push('');
  lines.push(`Run '${colors.cyan('nmm <command> --help')}' for specific command usage.`);

  return lines.join('\n');
}

export function renderCommandHelp(cmdName: string): string {
  const cmd = findCommandSpec(cmdName);
  if (!cmd) {
    return `Unknown command '${cmdName}'. Run 'nmm --help' for available commands.`;
  }

  const lines: string[] = [
    `${colors.bold('COMMAND:')} ${colors.cyan(cmd.name)} — ${cmd.summary}`,
    '',
    colors.bold('USAGE:'),
    `  ${cmd.usage}`,
    '',
  ];

  if (cmd.subcommands && cmd.subcommands.length > 0) {
    lines.push(colors.bold('SUBCOMMANDS:'));
    for (const sub of cmd.subcommands) {
      lines.push(`  ${colors.cyan(sub)}`);
    }
    lines.push('');
  }

  lines.push(colors.bold('OPTIONS:'));
  for (const opt of cmd.options) {
    const aliasStr = opt.alias ? `-${opt.alias}, ` : '    ';
    const optName = `--${opt.name}`;
    const flagStr = `${aliasStr}${optName}`.padEnd(24, ' ');
    const reqStr = opt.required ? ` ${colors.red('(required)')}` : '';
    const defStr = opt.defaultValue !== undefined ? ` ${colors.dim(`[default: ${String(opt.defaultValue)}]`)}` : '';
    lines.push(`  ${colors.yellow(flagStr)} ${opt.description}${reqStr}${defStr}`);
  }

  lines.push('');
  lines.push(colors.bold('EXAMPLES:'));
  for (const ex of cmd.examples) {
    lines.push(`  ${ex}`);
  }

  return lines.join('\n');
}
