// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: drag & drop bindings
// ─────────────────────────────────────────────────────────

import { handleFileSelection } from './fileSelection.ts';
import type { ImportModalHost } from './types.ts';

interface WebkitDirectoryReader {
  readEntries: (cb: (entries: WebkitFsEntry[]) => void, err?: (err: unknown) => void) => void;
}

interface WebkitFsEntry {
  isDirectory?: boolean;
  isFile?: boolean;
  fullPath?: string;
  name?: string;
  file?: (cb: (fileObj: File) => void, err?: (err: unknown) => void) => void;
  createReader?: () => WebkitDirectoryReader;
}

async function collectDirectoryFiles(
  host: ImportModalHost,
  firstItem: DataTransferItem
): Promise<boolean> {
  const typedItem = firstItem as DataTransferItem & {
    getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
    webkitGetAsEntry?: () => WebkitFsEntry | null;
  };

  if (typeof typedItem.getAsFileSystemHandle === 'function' && host.context.onDropDirectoryHandle) {
    try {
      const handle = await typedItem.getAsFileSystemHandle();
      if (handle && handle.kind === 'directory') {
        host.close();
        host.context.onDropDirectoryHandle(handle as FileSystemDirectoryHandle);
        return true;
      }
    } catch {
      // Fall back to webkitGetAsEntry or files below
    }
  }

  const entry = typedItem.webkitGetAsEntry?.();
  if (!entry || !entry.isDirectory || !host.context.onImportFolderFileList) {
    return false;
  }

  const collected: File[] = [];
  const readDirEntry = async (dirEntry: WebkitFsEntry, depth: number): Promise<void> => {
    if (depth > 8 || !dirEntry.createReader) return;
    const reader = dirEntry.createReader();
    const allSubEntries: WebkitFsEntry[] = [];
    while (true) {
      const batch = await new Promise<WebkitFsEntry[]>((resolve) => {
        reader.readEntries((res) => resolve(res || []), () => resolve([]));
      });
      if (batch.length === 0) break;
      allSubEntries.push(...batch);
    }
    for (const sub of allSubEntries) {
      if (sub.isFile && sub.file) {
        const f = await new Promise<File | null>((resolve) => {
          sub.file?.((fileObj: File) => resolve(fileObj), () => resolve(null));
        });
        if (f) {
          const relPath = String(sub.fullPath || f.name).replace(/^\/+/, '');
          try {
            Object.defineProperty(f, 'webkitRelativePath', { value: relPath, configurable: true });
          } catch {
            // ignore
          }
          collected.push(f);
        }
      } else if (sub.isDirectory) {
        await readDirEntry(sub, depth + 1);
      }
    }
  };

  await readDirEntry(entry, 0);
  if (collected.length > 0) {
    host.close();
    host.context.onImportFolderFileList(collected as unknown as FileList);
    return true;
  }
  return false;
}

export function bindDropzone(
  host: ImportModalHost,
  dropzone: HTMLElement,
  fileInput: HTMLInputElement | null
): void {
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-drag-over');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-drag-over');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-drag-over');
    void (async () => {
      const items = e.dataTransfer?.items;
      if (items && items.length > 0) {
        const handled = await collectDirectoryFiles(host, items[0]);
        if (handled) return;
      }
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        void handleFileSelection(host, e.dataTransfer.files[0], e.dataTransfer.files);
      }
    })();
  });
  dropzone.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('#btn-uimport-browse-folder, #lbl-uimport-browse-files, input')) return;
    fileInput?.click();
  });
}
