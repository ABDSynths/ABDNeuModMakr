// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Formats Command Handler
// ─────────────────────────────────────────────────────────

import type { ParsedCliArgs } from '../args.ts';
import { FORMAT_CATALOG, type SamplerFormatEntry } from '../schema/formatCatalog.ts';
import { reporter } from '../render/reporter.ts';
import { EXIT_CODES } from '../schema/exitCodes.ts';

export async function handleFormatsCommand(args: ParsedCliArgs): Promise<number> {
  let list: readonly SamplerFormatEntry[] = FORMAT_CATALOG;

  if (args.options['intake']) {
    list = list.filter((f) => f.intakeSupported);
  }
  if (args.options['export']) {
    list = list.filter((f) => f.exportSupported);
  }
  const familyFilter = typeof args.options['family'] === 'string' ? args.options['family'].toLowerCase() : undefined;
  if (familyFilter) {
    list = list.filter((f) => f.family.toLowerCase() === familyFilter);
  }

  if (args.json) {
    reporter.json(list);
    return EXIT_CODES.SUCCESS;
  }

  reporter.header(`Supported Universal Sampler & Audio Formats (${list.length} formats)`);

  const headers = ['Format ID', 'Name', 'Family', 'Intake', 'Export', 'Extensions'];
  const rows = list.map((f) => [
    f.id,
    f.name,
    f.family,
    f.intakeSupported ? 'YES' : '-',
    f.exportSupported ? 'YES' : '-',
    f.extensions.join(', '),
  ]);

  reporter.table(headers, rows);
  console.log(`\nRun 'nmm convert <file> --to <format>' to convert into any export-supported format.\n`);

  return EXIT_CODES.SUCCESS;
}
