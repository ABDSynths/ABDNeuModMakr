// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: ejecución de la exportación
// ─────────────────────────────────────────────────────────

import { formatKb } from '../../core/pathUtils.ts';
import { downloadBlob } from '../download.ts';
import { toast } from '../notify.ts';
import { buildExportOptions, type RawSamplerExportState } from './state.ts';
import type { RawSamplerExportModalContext } from './types.ts';

interface RawSamplerExportRun {
  state: RawSamplerExportState;
  context: RawSamplerExportModalContext;
  canExport: boolean;
  rerender(): void;
  close(): void;
}

export async function runRawSamplerExport(run: RawSamplerExportRun): Promise<void> {
  const { state, context, canExport, rerender, close } = run;
  if (state.isExporting || !canExport) return;

  const targets =
    state.selectedFormats.size > 0 ? Array.from(state.selectedFormats) : [state.currentFormat];

  state.isExporting = true;
  rerender();

  try {
    const exportedFiles: string[] = [];
    let totalBytesAll = 0;

    for (const fmt of targets) {
      const result = await context.core.exportRawSampler(buildExportOptions(state, fmt));

      const rawSlice = result.data.buffer.slice(
        result.data.byteOffset,
        result.data.byteOffset + result.data.byteLength
      ) as ArrayBuffer;
      const blob = new Blob([rawSlice], { type: result.mimeType });
      downloadBlob(blob, result.filename);

      exportedFiles.push(result.filename);
      totalBytesAll += result.stats.totalBytes;
      context.onExportSuccess?.(result.filename, result.stats.totalBytes);
    }

    const kbSize = formatKb(totalBytesAll);
    if (exportedFiles.length === 1) {
      toast(`Exportado ${exportedFiles[0]} (${kbSize} KB) correctamente.`, 'success');
    } else {
      toast(
        `Exportados ${exportedFiles.length} formatos simultáneamente (${kbSize} KB totales): ${exportedFiles.join(', ')}`,
        'success'
      );
    }

    state.isExporting = false;
    close();
  } catch (err) {
    state.isExporting = false;
    rerender();
    const msg = err instanceof Error ? err.message : String(err);
    toast(`Error al exportar: ${msg}`, 'error');
  }
}
