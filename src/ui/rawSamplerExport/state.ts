// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: estado y opciones
// ─────────────────────────────────────────────────────────

import type {
  RawAudioResolution,
  RawExportOptions,
  RawNormalization,
  RawPackagingLayout,
  RawSamplerFormat,
  RawSampleRate,
} from '../../core/export/rawSamplerTypes.ts';

/** Estado mutable del modal: lo posee el shell y los módulos lo reciben. */
export interface RawSamplerExportState {
  currentFormat: RawSamplerFormat;
  selectedFormats: Set<RawSamplerFormat>;
  resolution: RawAudioResolution;
  sampleRate: RawSampleRate;
  normalization: RawNormalization;
  layout: RawPackagingLayout;
  isExporting: boolean;
  bankName: string;
  author: string;
  license: string;
}

export function createRawSamplerExportState(): RawSamplerExportState {
  return {
    currentFormat: 'sf2',
    selectedFormats: new Set<RawSamplerFormat>(['sf2']),
    resolution: 'original',
    sampleRate: 'original',
    normalization: 'none',
    layout: 'folder_samples',
    isExporting: false,
    bankName: '',
    author: '',
    license: '',
  };
}

/** Opciones de exportación con los mismos fallbacks que el modal original. */
export function buildExportOptions(
  state: RawSamplerExportState,
  formatOverride?: RawSamplerFormat
): RawExportOptions {
  return {
    format: formatOverride ?? state.currentFormat,
    resolution: state.resolution,
    sampleRate: state.sampleRate,
    normalization: state.normalization,
    layout: state.layout,
    bankName: state.bankName.trim() || 'SamplerBank',
    author: state.author.trim() || 'ABDNeuModMakr User',
    license: state.license.trim() || 'CC-BY 4.0',
  };
}
