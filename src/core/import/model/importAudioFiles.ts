import type { Zone } from '../../types.ts';
import { syncExtendedRegionsFromClassicZones } from '../../extendedAdapter.ts';
import {
  buildZonesFromParsedItems,
  decodeSampleItems,
  maybeAutoDeriveModelName,
} from './audioFilesHelpers.ts';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_FILES,
  type AudioImportHost,
} from './types.ts';

/**
 * Imports real binary WAV / AIFF files selected via File Picker or Drag & Drop.
 */
export async function importAudioFiles(
  host: AudioImportHost,
  files: { name: string; buffer: ArrayBuffer }[],
  mode: 'samples' | 'by-name' = 'samples'
): Promise<Zone[]> {
  const candidateFiles = files.filter((f) => {
    const normalized = f.name.replace(/\\/g, '/');
    if (normalized.includes('__MACOSX/')) return false;
    const base = normalized.split('/').pop() ?? normalized;
    if (base.startsWith('.') || base.startsWith('._')) return false;
    return f.buffer && f.buffer.byteLength >= 44;
  });

  let session = host.getSession();
  if (candidateFiles.length === 0) return session?.zones ?? [];
  if (candidateFiles.length > MAX_IMPORT_FILES) {
    throw new Error(`Too many files for import (${candidateFiles.length}, max ${MAX_IMPORT_FILES})`);
  }

  const oversizedNames = candidateFiles
    .filter((f) => f.buffer.byteLength > MAX_IMPORT_FILE_BYTES)
    .map((f) => f.name);
  if (oversizedNames.length === candidateFiles.length) {
    throw new Error(
      `All ${candidateFiles.length} file(s) exceed the ${MAX_IMPORT_FILE_BYTES / (1024 * 1024)} MB per-file import limit: ${oversizedNames.slice(0, 3).join(', ')}${oversizedNames.length > 3 ? ', …' : ''}`
    );
  }
  if (!session) session = await host.ensureSession('Imported Multisample');

  const { items, skippedNames } = await decodeSampleItems(host, candidateFiles, mode, oversizedNames);
  if (items.length === 0) {
    const skipped = skippedNames.length > 0
      ? ` Skipped: ${skippedNames.slice(0, 3).join(', ')}${skippedNames.length > 3 ? ', …' : ''}.`
      : '';
    throw new Error(`No valid WAV or AIFF audio files could be decoded.${skipped}`);
  }

  host.pushHistory(`Import ${items.length} Sample(s)`);
  const newZones = buildZonesFromParsedItems(items);
  session.zones = newZones;
  session.extendedRegions = syncExtendedRegionsFromClassicZones(newZones);
  if (newZones[0]?.sampleLow) maybeAutoDeriveModelName(session, newZones[0].sampleLow);
  host.markDirty();
  return newZones;
}
