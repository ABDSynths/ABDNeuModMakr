// ─────────────────────────────────────────────────────────
// ImportHandlers — sample / session / model / NeuronDB import flows
// Extracted verbatim from App (src/main.ts). All mutable shell state
// (session, selection) and UI side-effects (log, refresh, drawers)
// go through ImportContext so this module owns no DOM singletons.
//
// Fachada: los flujos viven en ./import/handlers/ (oleada 2X); la clase
// conserva su API pública y solo orquesta los puertos de importación.
// ─────────────────────────────────────────────────────────

import type { NeuronDbModelEntry } from '../ui/bank/types.ts';
import * as flows from './import/handlers/index.ts';
import type { AudioImportMode, ImportContext, ImportKind, ImportMixedFn, NeuronDbSource } from './import/handlers/types.ts';
import { importFromDirectoryHandle } from './import/directoryImport.ts';
import { importFromWebkitFileList } from './import/webkitImport.ts';
import { importMixedFilesOrZip } from './import/mixedImport.ts';
import { scanSoundPresets as scanSoundPresetsFrom } from './import/neuronLibraryOps.ts';

export type { ImportContext } from './import/handlers/types.ts';

export class ImportHandlers {
  private ctx: ImportContext;
  private lastLibraryEntries: NeuronDbModelEntry[] = [];
  private lastLibraryPick: ((slot: number) => void) | null = null;
  /** Last configured library source, retained so refresh can rescan without a picker. */
  private lastNeuronDbSource: NeuronDbSource | null = null;

  constructor(ctx: ImportContext) {
    this.ctx = ctx;
  }

  loadSampleFileIntoZone(zoneId: string, slot: 'low' | 'high', file: File): Promise<void> {
    return flows.loadSampleFileIntoZone(this.ctx, zoneId, slot, file);
  }

  loadSampleFileIntoRegion(regionId: string, file: File): Promise<void> {
    return flows.loadSampleFileIntoRegion(this.ctx, regionId, file);
  }

  handleDroppedFiles(fileList: FileList): Promise<void> {
    return flows.handleDroppedFiles(this.ctx, fileList, this.mixedPort());
  }

  bindGlobalDragAndDrop(): void {
    flows.bindGlobalDragAndDrop(this.ctx, this.mixedPort());
  }

  triggerOpenSession(): void {
    flows.triggerOpenSession(this.ctx);
  }

  triggerFolderImport(): void {
    flows.triggerFolderImport(this.folderBridge());
  }

  triggerModelFolderImport(): void {
    flows.triggerModelFolderImport(this.folderBridge());
  }

  triggerConfigureNeuronDbFolder(): void {
    flows.triggerConfigureNeuronDbFolder(this.folderBridge());
  }

  triggerAudioImport(mode: AudioImportMode): void {
    flows.triggerAudioImport(this.mixedPort(), mode);
  }

  triggerSamplerImport(): void {
    flows.triggerSamplerImport(this.mixedPort());
  }

  triggerModelImport(): void {
    flows.triggerModelImport(this.mixedPort());
  }

  async scanSoundPresets(
    rootHandle: FileSystemDirectoryHandle,
    subDirs: Map<string, FileSystemDirectoryHandle>,
    directFiles: FileSystemFileHandle[]
  ): Promise<void> {
    await scanSoundPresetsFrom({ ctx: this.ctx }, rootHandle, subDirs, directFiles);
  }

  /** Live entries for the bank drawer's Library tab (pull model; mutated in place by scans). */
  public getLibraryEntries(): NeuronDbModelEntry[] {
    return this.lastLibraryEntries;
  }

  /** Load a library entry exactly like picking it in the NeuronDB modal. */
  public pickLibraryModel(slot: number): void {
    this.lastLibraryPick?.(slot);
  }

  public refreshNeuronDbFolder(): Promise<{ models: number; presets: number } | null> {
    return flows.refreshNeuronDbFolder(
      this.ctx,
      this.lastNeuronDbSource,
      async (source) => {
        const opts = { openModal: false, applyToSession: false };
        if (source.kind === 'handle') await this.importFromDirectoryHandle(source.dir, 'model', opts);
        else await this.importFromWebkitFileList(source.files, 'model', opts);
      },
      () => this.lastLibraryEntries.length
    );
  }

  async importFromDirectoryHandle(
    rootHandle: FileSystemDirectoryHandle,
    preferredKind: ImportKind,
    opts?: { openModal?: boolean; applyToSession?: boolean }
  ): Promise<void> {
    await importFromDirectoryHandle(flows.dirImportCtx(this.ports()), rootHandle, preferredKind, opts);
  }

  async importFromWebkitFileList(
    fileList: FileList,
    preferredKind: ImportKind,
    opts?: { openModal?: boolean; applyToSession?: boolean }
  ): Promise<void> {
    await importFromWebkitFileList(flows.webkitImportCtx(this.ports()), fileList, preferredKind, opts);
  }

  async importMixedFilesOrZip(
    fileList: FileList,
    preferredKind: ImportKind,
    audioMode: AudioImportMode = 'samples',
    sourceLabel = 'Import'
  ): Promise<void> {
    await importMixedFilesOrZip(flows.mixedImportCtx(this.ports()), fileList, preferredKind, audioMode, sourceLabel);
  }

  // ── Puertos internos ────────────────────────────────────────────────────
  private mixedPort(): ImportMixedFn {
    return flows.mixedFn((files, kind, mode, label) => this.importMixedFilesOrZip(files, kind, mode, label));
  }

  private ports(): flows.ContextPorts {
    return {
      ctx: this.ctx,
      scanSoundPresets: (rootHandle, subDirs, directFiles) =>
        this.scanSoundPresets(rootHandle, subDirs, directFiles),
      importMixedFilesOrZip: this.mixedPort(),
      setLibrarySource: (entries, pick) => {
        this.lastLibraryEntries = entries;
        this.lastLibraryPick = pick;
      },
    };
  }

  private folderBridge(): flows.FolderImportBridge {
    return {
      ctx: this.ctx,
      importFromDirectoryHandle: (dir, kind) => this.importFromDirectoryHandle(dir, kind),
      importFromWebkitFileList: (files, kind) => this.importFromWebkitFileList(files, kind),
      rememberNeuronDbSource: (source) => {
        this.lastNeuronDbSource = source;
      },
    };
  }
}
