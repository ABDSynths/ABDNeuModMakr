// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Table & Terminal Output Reporter
// ─────────────────────────────────────────────────────────

import { colors } from './ansi.ts';

export const reporter = {
  ok: (msg: string) => {
    console.log(`${colors.green('[OK]')} ${msg}`);
  },
  warn: (msg: string) => {
    console.warn(`${colors.yellow('[WARN]')} ${msg}`);
  },
  error: (msg: string) => {
    console.error(`${colors.red('[ERR]')} ${msg}`);
  },
  info: (msg: string) => {
    console.log(`${colors.cyan('[*]')} ${msg}`);
  },
  json: (data: unknown) => {
    console.log(JSON.stringify(data, null, 2));
  },
  blank: () => {
    console.log('');
  },
  divider: (length = 40) => {
    console.log(colors.dim('─'.repeat(length)));
  },
  header: (title: string) => {
    console.log(`\n${colors.bold(title)}`);
    console.log(colors.dim('─'.repeat(title.length + 4)));
  },
  table: (headers: string[], rows: string[][]) => {
    const colWidths = headers.map((h, i) => {
      const maxRow = rows.reduce((max, r) => Math.max(max, (r[i] ?? '').length), 0);
      return Math.max(h.length, maxRow);
    });

    const headerLine = headers.map((h, i) => colors.bold(h.padEnd(colWidths[i] + 2, ' '))).join('');
    const sepLine = colWidths.map((w) => colors.dim('─'.repeat(w) + '  ')).join('');

    console.log(headerLine);
    console.log(sepLine);

    for (const row of rows) {
      const rowLine = row.map((cell, i) => (cell ?? '').padEnd(colWidths[i] + 2, ' ')).join('');
      console.log(rowLine);
    }
  },
};
