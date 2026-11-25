// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Smart Import Modal: contratos
// ─────────────────────────────────────────────────────────

import type { CoreImportBoundary, CoreMediaBoundary } from '../../../core/CoreService.ts';
import type { WorkingMode } from '../../../core/types.ts';
import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import type { ImportPreflightReport } from '../../../core/import/importPreflight.ts';
import type { UniversalImportBankPayload } from '../../../core/import/presetPropagation.ts';

export interface UniversalImportModalContext {
  media: CoreMediaBoundary;
  importers: CoreImportBoundary;
  getCurrentWorkingMode: () => WorkingMode;
  onInjectBank: (data: UniversalImportBankPayload) => void;
  onOpenInAudioChopper?: (audioBuffer: ArrayBuffer, filename: string, sliceFrames?: number[]) => void;
  onImportRawAudioFiles?: (files: FileList | File[]) => void;
  onBrowseFolder?: () => void;
  onDropDirectoryHandle?: (dirHandle: FileSystemDirectoryHandle) => void;
  onImportFolderFileList?: (files: FileList) => void;
  onOpenBatchProcessorWithFiles?: (
    files: Array<{ name: string; buffer: ArrayBuffer }>,
    originTitle?: string
  ) => void;
  onOpenBatchProcessor?: () => void;
}

/** Estado mutable compartido entre la clase y sus módulos de vista/eventos. */
export interface ImportModalHost {
  readonly context: UniversalImportModalContext;
  backdropEl: HTMLElement | null;
  isInspecting: boolean;
  inspectionError: string | null;
  parsedPreset: ParsedSamplerPreset | null;
  preflightReport: ImportPreflightReport | null;
  rawFileBuffer: ArrayBuffer | null;
  rawFilename: string;
  optAutoExtend: boolean;
  optAdaptVelocity: boolean;
  optSwitchToExtended: boolean;
  close(): void;
  render(): void;
  resetState(): void;
}
