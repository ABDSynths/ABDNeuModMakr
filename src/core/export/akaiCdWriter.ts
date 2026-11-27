// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S1000/S2000 CD image writer
// ─────────────────────────────────────────────────────────
// Construye una imagen de CD Akai (2048 B por sector, sin ISO-9660) con una
// partición y un volumen: cabecera de 3 clusters, directorio en el cluster 3,
// ficheros contiguos desde el 4 y FAT coherente. El modo S3000 es experimental
// (192 B de cabecera y tipos 0xF0/0xF3) y hay que pedirlo explícitamente.
// Alcance y campos no interpretados: DOCS/AKAI_CD_WRITER.md.

import {
  AKAI_CD_CLUSTER,
  AKAI_CD_DIR_CLUSTER,
  AKAI_CD_FIRST_FILE_CLUSTER,
  AKAI_CD_MAX_CLUSTERS,
  AKAI_CD_MAX_DIR_ENTRIES,
  buildAkaiCdDirEntry,
  buildAkaiCdFat,
  buildAkaiCdPartitionHeader,
  type AkaiCdFatChain,
} from './akaiCdLayout.ts';
import { akaiCdHeaderSize, buildAkaiCdProgramBytes, buildAkaiCdSampleBytes } from './akaiCdObjects.ts';
import type { AkaiCdImageOptions, AkaiCdTarget } from './akaiCdTypes.ts';

interface PlannedFile {
  name: string;
  type: number;
  bytes: Uint8Array;
  start: number;
  blocks: number;
}

function resolveTarget(options: AkaiCdImageOptions): AkaiCdTarget {
  const target = options.target ?? 's1000';
  if (target === 's3000' && !options.experimentalS3000) {
    throw new Error(
      'Akai S3000 writing is experimental: pass experimentalS3000 to write 192-byte headers'
    );
  }
  return target;
}

function validate(options: AkaiCdImageOptions, target: AkaiCdTarget): void {
  const sampleNames = new Set(options.samples.map((sample) => sample.name.toUpperCase()));
  if (sampleNames.size !== options.samples.length) {
    throw new Error('Akai CD writer: duplicate sample names');
  }
  if (options.programs.length + options.samples.length > AKAI_CD_MAX_DIR_ENTRIES) {
    throw new Error(
      `Akai CD writer: ${options.programs.length + options.samples.length} files exceed the ` +
        `${AKAI_CD_MAX_DIR_ENTRIES}-entry directory of a ${target} volume`
    );
  }
  for (const program of options.programs) {
    if (program.keygroups.length === 0 || program.keygroups.length > 255) {
      throw new Error(`Akai CD writer: program "${program.name}" needs 1..255 keygroups`);
    }
    for (const keygroup of program.keygroups) {
      if (keygroup.zones.length === 0 || keygroup.zones.length > 4) {
        throw new Error(`Akai CD writer: "${program.name}" keygroups hold 1..4 velocity zones`);
      }
      for (const zone of keygroup.zones) {
        if (!sampleNames.has(zone.sample.toUpperCase())) {
          throw new Error(`Akai CD writer: "${program.name}" references missing sample "${zone.sample}"`);
        }
      }
    }
  }
}

function planFiles(options: AkaiCdImageOptions, target: AkaiCdTarget): PlannedFile[] {
  const programType = target === 's3000' ? 0xf0 : 0x70;
  const sampleType = target === 's3000' ? 0xf3 : 0x73;
  const planned: PlannedFile[] = [];
  for (const program of options.programs) {
    const bytes = buildAkaiCdProgramBytes(program, target);
    planned.push({ name: program.name, type: programType, bytes, start: 0, blocks: 0 });
  }
  for (const sample of options.samples) {
    const bytes = buildAkaiCdSampleBytes(sample, target);
    planned.push({ name: sample.name, type: sampleType, bytes, start: 0, blocks: 0 });
  }
  return planned;
}

function allocate(planned: PlannedFile[], partitionBlocks: number): AkaiCdFatChain[] {
  let cursor = AKAI_CD_FIRST_FILE_CLUSTER;
  for (const file of planned) {
    file.start = cursor;
    file.blocks = Math.max(1, Math.ceil(file.bytes.length / AKAI_CD_CLUSTER));
    cursor += file.blocks;
  }
  if (cursor > partitionBlocks) {
    throw new Error(
      `Akai CD writer: needs ${cursor} clusters but the partition holds ${partitionBlocks}`
    );
  }
  return planned.map((file) => ({ start: file.start, blocks: file.blocks }));
}

/** Imagen de CD Akai lista para grabar o comparar con un lector. */
export function writeAkaiCdImage(options: AkaiCdImageOptions): Uint8Array {
  const target = resolveTarget(options);
  validate(options, target);
  const partitionBlocks = options.partitionBlocks ?? AKAI_CD_MAX_CLUSTERS;
  if (!Number.isInteger(partitionBlocks) || partitionBlocks < 8 || partitionBlocks > AKAI_CD_MAX_CLUSTERS) {
    throw new Error(
      `Akai CD writer: partitionBlocks must be 8..${AKAI_CD_MAX_CLUSTERS} (got ${partitionBlocks})`
    );
  }
  if (options.programs.length === 0) throw new Error('Akai CD writer: at least one program is required');

  const planned = planFiles(options, target);
  const chains = allocate(planned, partitionBlocks);
  const image = new Uint8Array(partitionBlocks * AKAI_CD_CLUSTER);
  const fat = buildAkaiCdFat(partitionBlocks, chains);

  image.set(
    buildAkaiCdPartitionHeader(
      partitionBlocks,
      options.volumeName,
      target === 's3000' ? 3 : 1,
      fat
    ),
    0
  );

  const dirOffset = AKAI_CD_DIR_CLUSTER * AKAI_CD_CLUSTER;
  planned.forEach((file, index) => {
    const entry = buildAkaiCdDirEntry(
      file.name,
      file.type,
      file.bytes.length,
      file.start,
      options.discTag
    );
    image.set(entry, dirOffset + index * entry.length);
    image.set(file.bytes, file.start * AKAI_CD_CLUSTER);
  });
  return image;
}

/** Cabecera usada por el writer para el target; 150 (S1000/S2000) o 192. */
export function akaiCdBytesPerHeader(target: AkaiCdTarget = 's1000'): number {
  return akaiCdHeaderSize(target);
}
