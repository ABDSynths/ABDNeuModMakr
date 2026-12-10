// ─────────────────────────────────────────────────────────
// Import handlers — selectores de carpeta y drag & drop (oleada 2X)
// ─────────────────────────────────────────────────────────

import { toast } from '../../../ui/notify';
import type { ImportContext, ImportKind, ImportMixedFn, NeuronDbSource } from './types.ts';

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (opts?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>;
};

function reportError(ctx: ImportContext, prefix: string, err: unknown): void {
  if (err instanceof DOMException && err.name === 'AbortError') return;
  const msg = err instanceof Error ? err.message : String(err);
  ctx.log(`${prefix}: ${msg}`);
  toast(`Failed to ${prefix.toLowerCase()}: ${msg}`, 'error');
}

/**
 * Picker nativo de carpeta. Devuelve false si el navegador no lo soporta
 * (el llamante cae al `<input webkitdirectory>`); los errores del picker
 * —AbortError incluido— pasan por `onError`.
 */
function withDirectoryPicker(
  onDir: (dir: FileSystemDirectoryHandle) => Promise<void>,
  onError: (err: unknown) => void
): boolean {
  const win = window as DirectoryPickerWindow;
  if (typeof win.showDirectoryPicker !== 'function') return false;
  void (async () => {
    try {
      const dirHandle = await win.showDirectoryPicker!({ mode: 'read' });
      await onDir(dirHandle);
    } catch (err) {
      onError(err);
    }
  })();
  return true;
}

function webkitDirectoryInput(onFiles: (files: FileList) => Promise<void>): void {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  (fileInput as HTMLInputElement & { webkitdirectory?: boolean }).webkitdirectory = true;
  fileInput.addEventListener('change', async () => {
    const fileList = fileInput.files;
    if (!fileList || fileList.length === 0) return;
    await onFiles(fileList);
  });
  fileInput.click();
}

export interface FolderImportBridge {
  ctx: ImportContext;
  importFromDirectoryHandle: (dir: FileSystemDirectoryHandle, kind: ImportKind) => Promise<void>;
  importFromWebkitFileList: (files: FileList, kind: ImportKind) => Promise<void>;
  rememberNeuronDbSource: (source: NeuronDbSource) => void;
}

/** `triggerFolderImport` y `triggerModelFolderImport` comparten el flujo. */
function triggerKindFolderImport(
  bridge: FolderImportBridge,
  kind: ImportKind,
  errorPrefix: string
): void {
  const onError = (err: unknown): void => reportError(bridge.ctx, errorPrefix, err);
  if (
    withDirectoryPicker(async (dir) => {
      try {
        await bridge.importFromDirectoryHandle(dir, kind);
      } catch (err) {
        onError(err);
      }
    }, onError)
  ) {
    return;
  }
  webkitDirectoryInput((files) => bridge.importFromWebkitFileList(files, kind));
}

export function triggerFolderImport(bridge: FolderImportBridge): void {
  triggerKindFolderImport(bridge, 'audio', 'Folder import error');
}

export function triggerModelFolderImport(bridge: FolderImportBridge): void {
  triggerKindFolderImport(bridge, 'model', 'Model folder import error');
}

export function triggerConfigureNeuronDbFolder(bridge: FolderImportBridge): void {
  const { ctx } = bridge;
  const finish = async (): Promise<void> => {
    const bank = await ctx.core.loadBank();
    ctx.bank.setBank(bank, ctx.session?.processConfig.modelNumber ?? null);
    ctx.bank.open();
  };
  const onError = (err: unknown): void => reportError(ctx, 'Configure NeuronDB folder error', err);
  if (
    withDirectoryPicker(async (dir) => {
      try {
        bridge.rememberNeuronDbSource({ kind: 'handle', dir });
        await bridge.importFromDirectoryHandle(dir, 'model');
        await finish();
        ctx.log(`Configured NeuronDB folder: "${dir.name}".`);
      } catch (err) {
        onError(err);
      }
    }, onError)
  ) {
    return;
  }
  webkitDirectoryInput(async (files) => {
    bridge.rememberNeuronDbSource({ kind: 'files', files });
    await bridge.importFromWebkitFileList(files, 'model');
    await finish();
  });
}

export async function handleDroppedFiles(
  ctx: ImportContext,
  fileList: FileList,
  importMixed: ImportMixedFn
): Promise<void> {
  if (!fileList || fileList.length === 0) return;
  const files = Array.from(fileList);
  const imgFile = files.find(
    (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|svg|bmp|gif)$/i.test(f.name)
  );
  if (imgFile && ctx.onDropCoverImage) {
    await ctx.onDropCoverImage(imgFile);
    if (files.length === 1) return;
  }
  // Encrypted .sfpack drops use the universal modal so the masked password
  // prompt and the preflight gate run before anything is injected.
  if (files.length === 1 && /\.sfpack$/i.test(files[0].name) && ctx.onOpenUniversalImportFiles) {
    ctx.onOpenUniversalImportFiles(fileList);
    return;
  }
  await importMixed(fileList, 'model', 'samples', 'Drag & Drop');
}

export function bindGlobalDragAndDrop(ctx: ImportContext, importMixed: ImportMixedFn): void {
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  const shell = document.querySelector<HTMLElement>('#app-shell');
  if (!shell) return;

  shell.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  shell.addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void handleDroppedFiles(ctx, e.dataTransfer.files, importMixed);
    }
  });
}
