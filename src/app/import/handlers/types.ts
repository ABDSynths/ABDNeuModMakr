// ─────────────────────────────────────────────────────────
// Import handlers — contexto compartido (oleada 2X)
// ─────────────────────────────────────────────────────────

import type { CoreService, Session } from '../../../core';
import type { BankDrawer } from '../../../ui/BankDrawer';
import type { LibraryPickerPort } from '../../../ui/bank/libraryPickerAdapter.ts';
import type { BatchModelCandidate } from '../../../core/batch/types';

export interface ImportContext {
  core: CoreService;
  session: Session | null;
  selectedZoneId: string | null;
  log(msg: string): void;
  refresh(): void;
  readonly bank: BankDrawer;
  readonly neuronDb: LibraryPickerPort;
  onDropCoverImage?: (file: File) => Promise<void> | void;
  /** Opens the universal import modal (masked password + preflight gate). */
  onOpenUniversalImportFiles?: (files: FileList | File[]) => void;
  onOpenBatchProcessorWithSf2?: (buffer: ArrayBuffer, fileName: string) => void;
  onOpenBatchProcessorWithCandidates?: (candidates: BatchModelCandidate[], originTitle?: string) => void;
  onOpenBatchProcessorWithFiles?: (files: Array<{ name: string; buffer: ArrayBuffer }>, originTitle?: string) => void;
  onOpenBatchProcessor?: () => void;
}

/** Fuente de la última carpeta NeuronDB configurada, para rescanear sin picker. */
export type NeuronDbSource =
  | { kind: 'handle'; dir: FileSystemDirectoryHandle }
  | { kind: 'files'; files: FileList };

export type ImportKind = 'audio' | 'model';
export type AudioImportMode = 'samples' | 'by-name';

/** Puerta común a los flujos mixtos (`importMixedFilesOrZip`). */
export type ImportMixedFn = (
  files: FileList,
  preferredKind: ImportKind,
  audioMode: AudioImportMode,
  sourceLabel: string
) => Promise<void>;
