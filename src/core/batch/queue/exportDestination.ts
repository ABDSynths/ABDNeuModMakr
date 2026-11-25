// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Destination Exporter (ZIP Master / AxionikDB)
// ─────────────────────────────────────────────────────────

import type { ZipEntryInput } from '@abdsynths/shared/formats/neuron';
import { bridgeClient, type AxionikSaveFileEntry } from '../../bridge/BridgeClient.ts';
import type { BatchConfig, BatchModelCandidate } from '../types.ts';

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa !== 'undefined') {
    return btoa(binary);
  }
  const nodeBuf = (
    globalThis as unknown as {
      Buffer?: { from: (s: string, enc: string) => { toString: (e: string) => string } };
    }
  ).Buffer;
  if (nodeBuf) {
    return nodeBuf.from(binary, 'binary').toString('base64');
  }
  return '';
}

function appendEntriesToZip(
  entries: ZipEntryInput[],
  midiPatternFile: { name: string; buffer: ArrayBuffer } | null,
  slug: string,
  masterZipEntries: ZipEntryInput[]
): void {
  for (const entry of entries) {
    masterZipEntries.push({
      path: `${slug}/${entry.path}`,
      data: entry.data,
    });
  }
  if (midiPatternFile) {
    masterZipEntries.push({
      path: `${slug}/04_midi/${midiPatternFile.name}`,
      data: new Uint8Array(midiPatternFile.buffer),
    });
  }
}

export async function deliverCompiledCapsule(
  entries: ZipEntryInput[],
  midiPatternFile: { name: string; buffer: ArrayBuffer } | null,
  job: BatchModelCandidate,
  config: BatchConfig,
  masterZipEntries: ZipEntryInput[]
): Promise<void> {
  if (config.destination === 'zip-master') {
    appendEntriesToZip(entries, midiPatternFile, job.slug, masterZipEntries);
    return;
  }

  if (config.destination === 'axionikdb') {
    if (bridgeClient.isConnected()) {
      const filesToSave: AxionikSaveFileEntry[] = entries.map((e) =>
        typeof e.data === 'string'
          ? { path: e.path, content: e.data }
          : { path: e.path, content_b64: uint8ArrayToBase64(e.data) }
      );
      if (midiPatternFile) {
        filesToSave.push({
          path: `04_midi/${midiPatternFile.name}`,
          content_b64: uint8ArrayToBase64(new Uint8Array(midiPatternFile.buffer)),
        });
      }
      const targetSub = job.sublibrary || config.destinationSublibrary || 'Default';
      const libPath = (config.axionikDbPath || '').trim();
      if (!libPath) {
        throw new Error(
          'AxionikDB destination folder is not configured. Select a folder in Batch Preflight or Settings -> General.'
        );
      }
      await bridgeClient.saveAxionikModel(libPath, job.slug, filesToSave, 30000, targetSub);
    } else {
      appendEntriesToZip(entries, midiPatternFile, job.slug, masterZipEntries);
    }
  }
}
