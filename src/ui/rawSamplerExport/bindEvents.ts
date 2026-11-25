// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: eventos del DOM
// ─────────────────────────────────────────────────────────

import type {
  RawAudioResolution,
  RawNormalization,
  RawPackagingLayout,
  RawSamplerFormat,
  RawSampleRate,
} from '../../core/export/rawSamplerTypes.ts';
import { ALL_EXPORTABLE_SAMPLER_FORMATS } from './formats.ts';
import type { RawSamplerExportState } from './state.ts';

interface RawSamplerEventBindings {
  state: RawSamplerExportState;
  backdrop: HTMLElement;
  close(): void;
  rerender(): void;
  updateReport(): void;
  runExport(): void;
  onBack?: () => void;
}

export function bindRawSamplerEvents(b: RawSamplerEventBindings): void {
  const { state, backdrop, close, rerender, updateReport, runExport, onBack } = b;

  backdrop.querySelector('#btn-close-sampler-modal')?.addEventListener('click', () => close());

  // Back / Adjust button -> returns to ExportDestinationModal when available
  backdrop.querySelector('#btn-cancel-sampler-export')?.addEventListener('click', () => {
    close();
    onBack?.();
  });

  // Multi-format Select All / Only Active buttons
  backdrop.querySelector('#btn-raw-select-all')?.addEventListener('click', () => {
    state.selectedFormats = new Set(ALL_EXPORTABLE_SAMPLER_FORMATS.map((f) => f.id));
    rerender();
  });

  backdrop.querySelector('#btn-raw-select-single')?.addEventListener('click', () => {
    state.selectedFormats = new Set([state.currentFormat]);
    rerender();
  });

  // Individual checkboxes for multi-format selection
  backdrop.querySelectorAll<HTMLInputElement>('.raw-format-check').forEach((chk) => {
    chk.addEventListener('click', (e) => {
      e.stopPropagation();
      const fmt = chk.getAttribute('data-check-format') as RawSamplerFormat;
      if (!fmt) return;
      if (chk.checked) {
        state.selectedFormats.add(fmt);
        state.currentFormat = fmt;
      } else {
        if (state.selectedFormats.size > 1) {
          state.selectedFormats.delete(fmt);
          if (state.currentFormat === fmt) {
            const firstRemaining = Array.from(state.selectedFormats)[0];
            if (firstRemaining) state.currentFormat = firstRemaining;
          }
        } else {
          chk.checked = true;
        }
      }
      updateReport();
      rerender();
    });
  });

  // Format rows (clicking row inspects format and selects it; Ctrl/Shift/Checkbox toggles multi-select)
  backdrop.querySelectorAll<HTMLElement>('.raw-format-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      const fmt = btn.getAttribute('data-format') as RawSamplerFormat;
      if (!fmt) return;
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) {
        if (state.selectedFormats.has(fmt) && state.selectedFormats.size > 1) {
          state.selectedFormats.delete(fmt);
        } else {
          state.selectedFormats.add(fmt);
        }
      } else if (!state.selectedFormats.has(fmt)) {
        if (state.selectedFormats.size <= 1) {
          state.selectedFormats = new Set([fmt]);
        } else {
          state.selectedFormats.add(fmt);
        }
      }
      state.currentFormat = fmt;
      updateReport();
      rerender();
    });
  });

  const selRes = backdrop.querySelector<HTMLSelectElement>('#sel-audio-resolution');
  selRes?.addEventListener('change', () => {
    state.resolution = selRes.value as RawAudioResolution;
    updateReport();
    rerender();
  });

  const selRate = backdrop.querySelector<HTMLSelectElement>('#sel-audio-samplerate');
  selRate?.addEventListener('change', () => {
    state.sampleRate = selRate.value === 'original' ? 'original' : (Number(selRate.value) as RawSampleRate);
    updateReport();
    rerender();
  });

  const selNorm = backdrop.querySelector<HTMLSelectElement>('#sel-audio-norm');
  selNorm?.addEventListener('change', () => {
    state.normalization = selNorm.value as RawNormalization;
    updateReport();
    rerender();
  });

  const selLayout = backdrop.querySelector<HTMLSelectElement>('#sel-audio-layout');
  selLayout?.addEventListener('change', () => {
    state.layout = selLayout.value as RawPackagingLayout;
    updateReport();
    rerender();
  });

  const inputName = backdrop.querySelector<HTMLInputElement>('#input-bank-name');
  inputName?.addEventListener('input', () => {
    state.bankName = inputName.value;
  });

  const inputAuthor = backdrop.querySelector<HTMLInputElement>('#input-author');
  inputAuthor?.addEventListener('input', () => {
    state.author = inputAuthor.value;
  });

  const inputLicense = backdrop.querySelector<HTMLInputElement>('#input-license');
  inputLicense?.addEventListener('input', () => {
    state.license = inputLicense.value;
  });

  backdrop
    .querySelector<HTMLButtonElement>('#btn-run-sampler-export')
    ?.addEventListener('click', () => runExport());
}
