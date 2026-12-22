/**
 * Batch-extract E-mu Emulator I Track 34 sequences from .hfe disks into
 * Standard MIDI (.mid) and ABDMCX0X (.abdseq) files.
 *
 * Usage:
 *   npx tsx scripts/extract-emulator1-sequences.ts [--in <dir>] [--out <dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  decodeEmulator1Hfe,
  encodeEmulator1BinToAbdSeq,
  encodeEmulator1BinToMidi,
  parseEmulator1Track34,
} from '@abdsynths/shared/formats/sampler/index.ts';

const DEFAULT_IN = 'D:\\desarrollos\\ABDSynths\\_RESOURCES\\E-MU\\emulator I';
const DEFAULT_OUT = 'D:\\desarrollos\\ABDSynths\\ABDMCX0X\\WebUI\\public\\banks\\emulator_I\\sequences';

function parseArgs(argv: string[]): { inDir: string; outDir: string } {
  let inDir = DEFAULT_IN;
  let outDir = DEFAULT_OUT;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--in' && argv[i + 1]) inDir = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) outDir = argv[++i];
  }
  return { inDir, outDir };
}

function walkHfe(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkHfe(full, out);
    else if (ent.isFile() && ent.name.toLowerCase().endsWith('.hfe')) out.push(full);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

function slug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'seq';
}

function main(): void {
  const { inDir, outDir } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(inDir)) {
    console.error(`Input directory not found: ${inDir}`);
    process.exit(1);
  }
  const midiDir = path.join(outDir, 'midi');
  const seqDir = path.join(outDir, 'abdseq');
  fs.mkdirSync(midiDir, { recursive: true });
  fs.mkdirSync(seqDir, { recursive: true });

  const files = walkHfe(inDir);
  let disksWithSeq = 0;
  let binsWritten = 0;

  for (const file of files) {
    const bytes = new Uint8Array(fs.readFileSync(file));
    const disk = decodeEmulator1Hfe(bytes);
    const t34 = parseEmulator1Track34(disk.paramTrack);
    const nonEmpty = t34.bins.filter((b) => b.notes.length > 0);
    if (nonEmpty.length === 0) continue;

    disksWithSeq += 1;
    const base = path.basename(file, path.extname(file));
    for (const bin of nonEmpty) {
      const title = `${base} (Bin ${bin.binIndex})`.slice(0, 64);
      const stem = slug(`${base}_bin${bin.binIndex}`);
      const midi = encodeEmulator1BinToMidi(bin, title, t34.derivedBpm);
      const abdseq = encodeEmulator1BinToAbdSeq(bin, title, t34.derivedBpm);
      fs.writeFileSync(path.join(midiDir, `${stem}.mid`), midi);
      fs.writeFileSync(path.join(seqDir, `${stem}.abdseq`), JSON.stringify(abdseq, null, 2));
      binsWritten += 1;
    }
  }
  console.log(`Scanned ${files.length} HFE disks -> ${disksWithSeq} disks with sequences, ${binsWritten} bins exported (.mid + .abdseq) to ${outDir}`);
}

main();
