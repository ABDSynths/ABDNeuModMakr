// ─────────────────────────────────────────────────────────
// Import handlers — disparadores de `<input type="file">` (oleada 2X)
// ─────────────────────────────────────────────────────────

import { SUPPORTED_AUDIO_ACCEPT } from '@abdsynths/shared/formats/neuron';
import type { AudioImportMode, ImportMixedFn } from './types.ts';

/** Extensiones de sampler posteriores a `.sf2`/`.sfz` (sin `.zip`, que va en otra posición). */
const SAMPLER_CORE = `.iso,.img,.dsk,.bin,.hda,.out,.efe,.ede,.gkh,.e4b,.esi,.exb,.xpn,.xpm,.xty,.xtd,.dspreset,.nki,.vstpreset,.fxp,.multisample,.adv,.exs,.talsmpl,.txprog,.kmp,.ksf,.dls,.akp,.pgm,.set,.krz,.k25,.k26,.x7u,.x8u,.x3a,.fzv,.fzf,.s3p,.sxt,.dwp,.sfpack`;

const AUDIO_IMPORT_ACCEPT = `${SUPPORTED_AUDIO_ACCEPT},.sf2,.sfz,.zip,${SAMPLER_CORE}`;
const SAMPLER_IMPORT_ACCEPT = `.sf2,.sfz,${SAMPLER_CORE},${SUPPORTED_AUDIO_ACCEPT},.zip`;

/** Abre un input efímero y entrega la selección al flujo mixto. */
function pickFiles(
  accept: string | null,
  onFiles: (files: FileList) => Promise<void>
): void {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  if (accept !== null) fileInput.accept = accept;
  fileInput.addEventListener('change', async () => {
    const fileList = fileInput.files;
    if (!fileList || fileList.length === 0) return;
    await onFiles(fileList);
  });
  fileInput.click();
}

export function triggerAudioImport(importMixed: ImportMixedFn, mode: AudioImportMode): void {
  pickFiles(AUDIO_IMPORT_ACCEPT, (files) => {
    const modeLabel =
      mode === 'by-name' ? 'Import by Name (Ctrl+N)' : 'Import Samples / SF2 / SFZ (Ctrl+I)';
    return importMixed(files, 'audio', mode, modeLabel);
  });
}

export function triggerSamplerImport(importMixed: ImportMixedFn): void {
  pickFiles(SAMPLER_IMPORT_ACCEPT, (files) =>
    importMixed(files, 'audio', 'samples', 'Import SoundFont / SFZ')
  );
}

export function triggerModelImport(importMixed: ImportMixedFn): void {
  // Do not set a restrictive `accept` filter here: Windows File Explorer hides
  // extensionless files like `MName` when custom extension filters are active.
  pickFiles(null, (files) => importMixed(files, 'model', 'samples', 'Import Model Files / .zip'));
}
