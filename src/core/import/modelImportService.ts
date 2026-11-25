// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model & Sample Import Service (Barrel)
// Modularized in Oleada 2D into src/core/import/model/*.ts
// ─────────────────────────────────────────────────────────

export {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_FILES,
  type AudioImportHost,
  type ModelImportHost,
} from './model/types.ts';
export {
  importSamplesFromFolder,
  maybeAutoDeriveModelName,
} from './model/audioFilesHelpers.ts';
export { importAudioFiles } from './model/importAudioFiles.ts';
export { importModelFiles } from './model/importModelFiles.ts';
