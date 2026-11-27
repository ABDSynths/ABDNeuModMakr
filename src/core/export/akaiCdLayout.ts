// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S1000/S2000 CD: filesystem layout primitives
// ─────────────────────────────────────────────────────────
// Offsets tomados de las notas MIT de akai-disk-tools y AKAI-CD-ISO-MAKER
// (ver DOCS/AKAI_CD_WRITER.md): cabecera de partición de 3 clusters, tabla de
// volúmenes en 0xCA, FAT en 0x70A y entradas de directorio de 24 bytes.

export const AKAI_CD_CLUSTER = 0x2000;
/** Clusters 0..2 son la cabecera; el directorio del primer volumen es el 3. */
export const AKAI_CD_DIR_CLUSTER = 3;
export const AKAI_CD_FIRST_FILE_CLUSTER = 4;
export const AKAI_CD_HEADER_CLUSTERS = 3;
export const AKAI_CD_MAX_DIR_ENTRIES = 126;
export const AKAI_CD_MAX_CLUSTERS = 0x1e00;
export const AKAI_CD_DEFAULT_TAG = 0x041e;

const VOLUME_TABLE_OFFSET = 0x0ca;
const VOLUME_TABLE_ENTRIES = 100;
const FAT_OFFSET = 0x70a;
const FAT_SYSTEM = 0x4000;
const FAT_END = 0xc000;
const PARTITION_TABLE_OFFSET = 0x0004;
const PARTITION_TABLE_ENTRIES = 97;
const PARTITION_STEP = 3333;
const PARTITION_ECHO_OFFSET = 0x00c6;
const PARTITION_ECHO_DELTA = 0xb9d5;

const AKAI_CHARSET = '0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ#+-.';

/** 12 bytes en el charset Akai; lo desconocido se convierte en espacio. */
export function encodeAkaiText(text: string, length = 12): Uint8Array {
  const out = new Uint8Array(length).fill(AKAI_CHARSET.indexOf(' '));
  const upper = text.toUpperCase();
  for (let i = 0; i < Math.min(length, upper.length); i++) {
    const code = AKAI_CHARSET.indexOf(upper[i]);
    out[i] = code < 0 ? AKAI_CHARSET.indexOf(' ') : code;
  }
  return out;
}

export interface AkaiCdFatChain {
  start: number;
  blocks: number;
}

/**
 * FAT de la partición: 0 libre, 0x4000 sistema/directorio, 0xC000 fin de
 * cadena y, en medio, el siguiente cluster. Cada fichero es contiguo aquí,
 * pero la cadena se escribe para que el disco sea coherente.
 */
export function buildAkaiCdFat(partitionBlocks: number, chains: readonly AkaiCdFatChain[]): Uint16Array {
  const fat = new Uint16Array(partitionBlocks);
  for (let cluster = 0; cluster <= AKAI_CD_DIR_CLUSTER; cluster++) fat[cluster] = FAT_SYSTEM;
  for (const chain of chains) {
    for (let i = 0; i < chain.blocks; i++) {
      const cluster = chain.start + i;
      fat[cluster] = i === chain.blocks - 1 ? FAT_END : cluster + 1;
    }
  }
  return fat;
}

/** Entrada de directorio de 24 B; el size es el tamaño en bytes (24 bits). */
export function buildAkaiCdDirEntry(
  name: string,
  type: number,
  size: number,
  start: number,
  tag = AKAI_CD_DEFAULT_TAG
): Uint8Array {
  const entry = new Uint8Array(24);
  const view = new DataView(entry.buffer);
  entry.set(encodeAkaiText(name), 0);
  entry.fill(0x20, 12, 16);
  entry[16] = type & 0xff;
  const bytes = Math.max(0, Math.min(size, 0xffffff));
  entry[17] = bytes & 0xff;
  entry[18] = (bytes >> 8) & 0xff;
  entry[19] = (bytes >> 16) & 0xff;
  view.setUint16(20, start, true);
  view.setUint16(22, tag, true);
  return entry;
}

function writeVolume(
  block: Uint8Array,
  view: DataView,
  index: number,
  name: string,
  type: number,
  start: number
): void {
  const offset = VOLUME_TABLE_OFFSET + index * 16;
  block.set(encodeAkaiText(name), offset);
  view.setUint16(offset + 12, type, true);
  view.setUint16(offset + 14, start, true);
}

/**
 * Cabecera de partición completa (clusters 0..2): tamaño, 97 u16 con la suma
 * de 0x0D05, eco del tamaño en 0xC6, `2F 00` en 0xC8, tabla de volúmenes y FAT.
 */
export function buildAkaiCdPartitionHeader(
  partitionBlocks: number,
  volumeName: string,
  volumeType: number,
  fat: Uint16Array
): Uint8Array {
  const block = new Uint8Array(AKAI_CD_HEADER_CLUSTERS * AKAI_CD_CLUSTER);
  const view = new DataView(block.buffer);
  view.setUint16(0, partitionBlocks, true);
  for (let i = 0; i < PARTITION_TABLE_ENTRIES; i++) {
    view.setUint16(PARTITION_TABLE_OFFSET + i * 2, ((i + 1) * PARTITION_STEP) & 0xffff, true);
  }
  view.setUint16(PARTITION_ECHO_OFFSET, (PARTITION_ECHO_DELTA + partitionBlocks) & 0xffff, true);
  block[PARTITION_ECHO_OFFSET + 2] = 0x2f;
  block[PARTITION_ECHO_OFFSET + 3] = 0x00;
  for (let i = 0; i < VOLUME_TABLE_ENTRIES; i++) {
    if (i === 0) writeVolume(block, view, i, volumeName, volumeType, AKAI_CD_DIR_CLUSTER);
    else writeVolume(block, view, i, `VOLUME ${String(i + 1).padStart(3, '0')}`, 0, 0);
  }
  for (let i = 0; i < fat.length; i++) view.setUint16(FAT_OFFSET + i * 2, fat[i], true);
  return block;
}
