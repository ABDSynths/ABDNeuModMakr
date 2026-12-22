#!/usr/bin/env npx tsx
import fs from 'node:fs';
import path from 'node:path';
import { listEmulator1DiskPrograms } from '@abdsynths/shared/formats/sampler/index.ts';
import { parseUniversalSamplerCapped } from '../src/core/import/rawSampler/parse.ts';
import { exportPresetToTarget } from '../cli/export/writeTargets.ts';

type Mode = 'smart' | 'split' | 'all';

const DEFAULT_SRC = 'D:\\desarrollos\\ABDSynths\\_RESOURCES\\E-MU\\emulator I';
const WEBUI_BANKS = 'D:\\desarrollos\\ABDSynths\\ABDMCX0X\\WebUI\\public\\banks\\emulator_I';

function resolveDefaultOutDir(): string {
  return WEBUI_BANKS;
}

function parseArgs(argv: string[]) {
  let src = DEFAULT_SRC;
  let out = resolveDefaultOutDir();
  let mode: Mode = 'smart';
  let alsoWebUi = false;
  let overwrite = false;
  let dryRun = false;
  let limit = 0;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--src' && argv[i + 1]) src = argv[++i];
    else if (a === '--out' && argv[i + 1]) out = argv[++i];
    else if (a === '--mode' && argv[i + 1]) {
      const m = argv[++i];
      if (m === 'smart' || m === 'split' || m === 'all') mode = m;
    } else if (a === '--also-webui') alsoWebUi = true;
    else if (a === '--overwrite') overwrite = true;
    else if (a === '--dry-run') dryRun = true;
    else if (a === '--limit' && argv[i + 1]) limit = Math.max(0, Number.parseInt(argv[++i], 10) || 0);
  }
  return { src, out, mode, alsoWebUi, overwrite, dryRun, limit };
}

function walkHfe(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkHfe(full));
    else if (ent.isFile() && ent.name.toLowerCase().endsWith('.hfe')) out.push(full);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

function collectionFolder(srcRoot: string, filePath: string): string {
  const rel = path.relative(srcRoot, filePath).replace(/\\/g, '/').toLowerCase();
  if (rel.includes('master sound library')) return 'Master';
  if (rel.includes('ssm sound library')) return 'SSM';
  if (rel.includes('unsorted sounds')) return 'Unsorted';
  return 'Other';
}

const slug = (s: string): string =>
  s.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'Bank';

function buildTargetBase(filePath: string, collection: string): { prefix: string; lower: string; upper: string; distinctSplit: boolean } {
  const stem = path.basename(filePath, path.extname(filePath)).trim();
  const numMatch = stem.match(/^#(\d+)\s+(.+)$/);
  const numTag = numMatch ? numMatch[1].padStart(3, '0') : '';
  const body = (numMatch ? numMatch[2] : stem).trim();
  const cleanBody = collection === 'SSM' ? body.replace(/^SSM\s+/i, '') : body;
  const parts = cleanBody.split(/\s+-\s+|-/).map((p) => p.trim()).filter(Boolean);
  const lower = parts[0] || cleanBody;
  const upper = parts.length >= 2 ? parts.slice(1).join(' ') : lower;
  const distinctSplit = parts.length >= 2 && lower.toLowerCase() !== upper.toLowerCase();
  const prefix = numTag ? `E1_${numTag}` : (collection === 'SSM' ? 'E1_SSM' : 'E1');
  return { prefix, lower, upper, distinctSplit };
}

function selectPrograms(
  progs: ReturnType<typeof listEmulator1DiskPrograms>,
  mode: Mode,
  distinctSplit: boolean,
): Array<{ id: string; suffix: string; label: string }> {
  const ids = new Set(progs.map((p) => p.id));
  const out: Array<{ id: string; suffix: string; label: string }> = [];
  if (ids.has('split')) out.push({ id: 'split', suffix: '', label: 'Split' });
  const wantSeparate = mode === 'all' || (mode === 'smart' && distinctSplit && ids.has('lower') && ids.has('upper'));
  if (wantSeparate) {
    if (ids.has('lower')) out.push({ id: 'lower', suffix: 'A', label: 'Lower' });
    if (ids.has('upper')) out.push({ id: 'upper', suffix: 'B', label: 'Upper' });
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.src)) {
    console.error(`Source directory not found: ${opts.src}`);
    process.exit(1);
  }
  const allFiles = walkHfe(opts.src);
  const files = opts.limit > 0 ? allFiles.slice(0, opts.limit) : allFiles;
  const t0 = Date.now();
  let written = 0, skipped = 0, planned = 0, errors = 0;

  console.log(`Emulator I HFE -> .abdbank (${opts.dryRun ? 'DRY RUN' : 'CONVERT'})`);
  console.log(`  Source : ${opts.src} (${files.length}/${allFiles.length} .hfe)`);
  console.log(`  Output : ${opts.out}`);
  if (opts.alsoWebUi) console.log(`  WebUI  : ${WEBUI_BANKS}`);
  console.log(`  Mode   : ${opts.mode}\n`);

  for (let i = 0; i < files.length; i++) {
    const filePath = files[i];
    const col = collectionFolder(opts.src, filePath);
    const info = buildTargetBase(filePath, col);
    try {
      const buf = fs.readFileSync(filePath);
      const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      const progs = listEmulator1DiskPrograms(bytes, path.basename(filePath));
      const targets = selectPrograms(progs, opts.mode, info.distinctSplit);

      for (const tgt of targets) {
        const namePart = tgt.id === 'lower' ? info.lower
          : tgt.id === 'upper' ? info.upper
          : (info.distinctSplit ? `${info.lower}_${info.upper}` : info.lower);
        const fileName = `${info.prefix}${tgt.suffix}_${slug(namePart)}.abdbank`;
        const outPath = path.join(opts.out, col, fileName);
        planned++;

        if (opts.dryRun) continue;
        if (!opts.overwrite && fs.existsSync(outPath)) {
          skipped++;
          continue;
        }
        const parsed = await parseUniversalSamplerCapped(path.basename(filePath), ab, undefined, tgt.id);
        const bankLabel = tgt.id === 'split'
          ? (info.distinctSplit ? `${info.lower} / ${info.upper}` : info.lower)
          : `${tgt.id === 'lower' ? info.lower : info.upper} (${tgt.label})`;
        const res = await exportPresetToTarget(parsed, 'abdbank', { bankName: bankLabel });
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, res.data);
        if (opts.alsoWebUi) {
          const webOut = path.join(WEBUI_BANKS, col, fileName);
          fs.mkdirSync(path.dirname(webOut), { recursive: true });
          fs.writeFileSync(webOut, res.data);
        }
        written++;
        console.log(`[${String(i + 1).padStart(3)}/${files.length}] ${col}/${fileName}`);
      }
    } catch (err) {
      errors++;
      console.error(`[ERR] ${path.basename(filePath)}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\nDone in ${secs}s — disks: ${files.length}, planned: ${planned}, written: ${written}, skipped: ${skipped}, errors: ${errors}`);
  if (errors > 0) process.exit(1);
}

main();
