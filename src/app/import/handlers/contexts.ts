// ─────────────────────────────────────────────────────────
// Import handlers — puertos hacia los flujos de importación (oleada 2X)
// ─────────────────────────────────────────────────────────

import { loadModelDirSlot as loadModelDirSlotImpl, readModelDirFiles } from '../neuronLibraryOps.ts';
import {
  expandNestedZipBuffer,
  maybeOpenTriageGate,
  readMixedDirectoryHandleForTriage,
} from '../triageOps.ts';
import type {
  DirectoryImportContext,
  MixedImportContext,
  TriageGateFn,
  TriageOpsContext,
  WebkitImportContext,
} from '../types.ts';
import type { ImportContext, ImportKind, ImportMixedFn } from './types.ts';

export interface ContextPorts {
  ctx: ImportContext;
  scanSoundPresets: DirectoryImportContext['scanSoundPresets'];
  importMixedFilesOrZip: ImportMixedFn;
  setLibrarySource: DirectoryImportContext['setLibrarySource'];
}

/** El triage gate reentra en el flujo mixto a través del propio host. */
const triageGate =
  (ports: ContextPorts): TriageGateFn =>
  (expanded, sourceLabel, audioMode, preferredKind) =>
    maybeOpenTriageGate(
      { ctx: ports.ctx, importMixedFilesOrZip: ports.importMixedFilesOrZip },
      expanded,
      sourceLabel,
      audioMode,
      preferredKind
    );

export function dirImportCtx(ports: ContextPorts): DirectoryImportContext {
  return {
    ctx: ports.ctx,
    readModelDirFiles: (modelDir, folderPrefix) => readModelDirFiles(modelDir, folderPrefix),
    scanSoundPresets: ports.scanSoundPresets,
    loadModelDirSlot: (modelSubDirs, chosenSlot) => loadModelDirSlotImpl({ ctx: ports.ctx }, modelSubDirs, chosenSlot),
    setLibrarySource: ports.setLibrarySource,
    readMixedDirectoryHandleForTriage: (rootHandle) => readMixedDirectoryHandleForTriage(rootHandle),
    maybeOpenTriageGate: triageGate(ports),
  };
}

export function webkitImportCtx(ports: ContextPorts): WebkitImportContext {
  return {
    ctx: ports.ctx,
    setLibrarySource: ports.setLibrarySource,
    maybeOpenTriageGate: triageGate(ports),
    expandNestedZipBuffer: (bytes, prefix, out, depth) => expandNestedZipBuffer(bytes, prefix, out, depth),
  };
}

export function mixedImportCtx(ports: ContextPorts): MixedImportContext {
  return {
    ctx: ports.ctx,
    setLibrarySource: ports.setLibrarySource,
    maybeOpenTriageGate: triageGate(ports),
  };
}

export function triageCtx(ports: ContextPorts): TriageOpsContext {
  return { ctx: ports.ctx, importMixedFilesOrZip: ports.importMixedFilesOrZip };
}

/** Puerta mixta tal como la consumen los disparadores de `<input type="file">`. */
export function mixedFn(importMixed: (files: FileList, kind: ImportKind, mode: 'samples' | 'by-name', label: string) => Promise<void>): ImportMixedFn {
  return (files, kind, mode, label) => importMixed(files, kind, mode, label);
}
