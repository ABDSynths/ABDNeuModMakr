// ─────────────────────────────────────────────────────────
// Triage — lectura de carpetas mixtas vía FileSystemDirectoryHandle (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { isTriageContainerFileName, type TriageExpandedFile } from '../../triageGate.ts';
import { expandNestedZipBuffer } from './zipExpansion.ts';
import { preflightFileBeforeRead } from '../../../core/import/preflightGate.ts';

/**
 * DirectoryHandle (`showDirectoryPicker`) variant: reads mixed folders carrying
 * preset containers + audio/other files so the triage gate can inspect them.
 */
export async function readMixedDirectoryHandleForTriage(
  rootHandle: FileSystemDirectoryHandle
): Promise<TriageExpandedFile[] | null> {
  type IterDir = FileSystemDirectoryHandle & {
    values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
  };
  const entries: { rel: string; handle: FileSystemFileHandle }[] = [];
  let hasContainer = false;
  let hasOther = false;
  const walk = async (dir: FileSystemDirectoryHandle, prefix: string, depth: number): Promise<void> => {
    for await (const entry of (dir as IterDir).values()) {
      if (entry.name.startsWith('.') || entry.name.startsWith('._') || entry.name === '__MACOSX') {
        continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === 'file') {
        if (isTriageContainerFileName(entry.name)) {
          hasContainer = true;
        } else {
          hasOther = true;
        }
        entries.push({ rel, handle: entry as FileSystemFileHandle });
      } else if (entry.kind === 'directory' && depth < 8) {
        await walk(entry as FileSystemDirectoryHandle, rel, depth + 1);
      }
    }
  };
  await walk(rootHandle, '', 0);
  if (!hasContainer || (!hasOther && entries.length < 1)) return null;
  const expanded: TriageExpandedFile[] = [];
  for (const item of entries) {
    try {
      const f = await item.handle.getFile();
      const preflight = await preflightFileBeforeRead(f, { strict: false });
      if (!preflight.ok) continue;
      const buf = await f.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const isPkZip =
        item.rel.toLowerCase().endsWith('.zip') &&
        bytes.byteLength >= 4 &&
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05);
      if (isPkZip) {
        await expandNestedZipBuffer(bytes, item.rel.replace(/\.zip$/i, ''), expanded, 1);
      } else {
        expanded.push({ name: item.rel, buffer: buf });
      }
    } catch {
      // skip unreadable file
    }
  }
  return expanded.length >= 2 ? expanded : null;
}
