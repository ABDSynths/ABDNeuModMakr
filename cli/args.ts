// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Robust Argument Parsing Engine
// ─────────────────────────────────────────────────────────

export interface ParsedCliArgs {
  command?: string;
  subcommand?: string;
  positionals: string[];
  options: Record<string, string | boolean | number>;
  help: boolean;
  version: boolean;
  schema: boolean;
  json: boolean;
}

export function parseCliArgs(rawArgv: string[]): ParsedCliArgs {
  const args = rawArgv.slice(2); // Skip node binary and script path
  const positionals: string[] = [];
  const options: Record<string, string | boolean | number> = {};

  let help = false;
  let version = false;
  let schema = false;
  let json = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--version' || arg === '-v' || arg === '-V') {
      if (positionals.length === 0) {
        version = true;
      } else {
        options['verbose'] = true;
      }
      continue;
    }
    if (arg === '--schema') {
      schema = true;
      continue;
    }
    if (arg === '--json' || arg === '-j') {
      json = true;
      options['json'] = true;
      continue;
    }
    if (arg === '--mcp') {
      options['mcp'] = true;
      continue;
    }

    if (arg.startsWith('--')) {
      const rest = arg.slice(2);
      if (rest.startsWith('no-')) {
        options[rest.slice(3)] = false;
        continue;
      }
      const eqIdx = rest.indexOf('=');
      if (eqIdx !== -1) {
        const key = rest.slice(0, eqIdx);
        const val = rest.slice(eqIdx + 1);
        options[key] = coerceValue(val);
      } else {
        const next = args[i + 1];
        if (next !== undefined && !next.startsWith('-')) {
          options[rest] = coerceValue(next);
          i++;
        } else {
          options[rest] = true;
        }
      }
      continue;
    }

    if (arg.startsWith('-') && arg.length > 1) {
      const shortKey = arg.slice(1);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('-')) {
        options[shortKey] = coerceValue(next);
        i++;
      } else {
        options[shortKey] = true;
      }
      continue;
    }

    positionals.push(arg);
  }

  let command: string | undefined;
  let subcommand: string | undefined;

  if (positionals.length > 0) {
    command = positionals[0].toLowerCase();
    if (command === 'bank' && positionals.length > 1) {
      subcommand = positionals[1].toLowerCase();
    }
  }

  return {
    command,
    subcommand,
    positionals,
    options,
    help,
    version,
    schema,
    json,
  };
}

function coerceValue(val: string): string | boolean | number {
  if (val === 'true') return true;
  if (val === 'false') return false;
  const num = Number(val);
  if (!Number.isNaN(num) && val.trim() !== '') return num;
  return val;
}
