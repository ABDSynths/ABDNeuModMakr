// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: DOM event bindings
// ─────────────────────────────────────────────────────────

import { bindDropzone } from './dropzoneBindings.ts';
import { handleFileSelection } from './fileSelection.ts';
import { handleProceed } from './proceed.ts';
import type { ImportModalHost } from './types.ts';

export function bindEvents(host: ImportModalHost): void {
  const root = host.backdropEl;
  if (!root) return;

  // Close buttons
  root.querySelector('#btn-uimport-close')?.addEventListener('click', () => host.close());
  root.querySelector('#btn-uimport-cancel')?.addEventListener('click', () => {
    if (host.preflightReport) {
      host.resetState();
      host.render();
    } else {
      host.close();
    }
  });

  // File input browse
  const fileInput = root.querySelector<HTMLInputElement>('#uimport-file-input');
  fileInput?.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length > 0) {
      void handleFileSelection(host, fileInput.files[0], fileInput.files);
    }
  });

  // Folder input browse
  const folderInput = root.querySelector<HTMLInputElement>('#uimport-folder-input');
  folderInput?.addEventListener('change', () => {
    if (folderInput.files && folderInput.files.length > 0) {
      if (host.context.onImportFolderFileList) {
        const files = folderInput.files;
        host.close();
        host.context.onImportFolderFileList(files);
      } else {
        void handleFileSelection(host, folderInput.files[0], folderInput.files);
      }
    }
  });

  root.querySelector<HTMLButtonElement>('#btn-uimport-browse-folder')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (host.context.onBrowseFolder) {
      host.close();
      host.context.onBrowseFolder();
    } else {
      folderInput?.click();
    }
  });

  root.querySelector<HTMLElement>('#lbl-uimport-browse-files')?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  // Drag and Drop (Files + Directories)
  const dropzone = root.querySelector<HTMLElement>('#uimport-dropzone');
  if (dropzone) {
    bindDropzone(host, dropzone, fileInput);
  }

  // Checkbox state tracking (las tres opciones del preflight)
  type PreflightOption = 'optAutoExtend' | 'optAdaptVelocity' | 'optSwitchToExtended';
  const checkboxes: Array<[selector: string, key: PreflightOption]> = [
    ['#chk-auto-extend', 'optAutoExtend'],
    ['#chk-adapt-vel', 'optAdaptVelocity'],
    ['#chk-switch-ext', 'optSwitchToExtended'],
  ];
  for (const [selector, key] of checkboxes) {
    const checkbox = root.querySelector<HTMLInputElement>(selector);
    checkbox?.addEventListener('change', () => {
      host[key] = checkbox.checked;
      host.render();
    });
  }

  // Audio chopper action button
  root.querySelector('#btn-uimport-chopper')?.addEventListener('click', () => {
    if (!host.parsedPreset) return;
    const firstBuf = host.parsedPreset.audioBuffers.values().next().value ?? host.rawFileBuffer;
    const targetName =
      host.parsedPreset.audioBuffers.size > 0 ? host.parsedPreset.presetName : host.rawFilename;
    if (firstBuf && host.context.onOpenInAudioChopper) {
      const sliceFrames = host.parsedPreset.sliceFrames;
      host.close();
      host.context.onOpenInAudioChopper(firstBuf, targetName, sliceFrames);
    }
  });

  // Proceed action button
  root.querySelector('#btn-uimport-proceed')?.addEventListener('click', () => {
    handleProceed(host);
  });
}
