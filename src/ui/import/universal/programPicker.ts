// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: shared multi-program picker
//
// Unifica la selección de programa dentro de contenedores multi-instrumento
// (NeuronDB / ZIP / discos) y el envío del contenedor al Batch Processor.
// ─────────────────────────────────────────────────────────

import { MultiInstrumentModal } from '../../MultiInstrumentModal.ts';
import type {
  MultiInstrumentContainerFormat,
  MultiInstrumentItem,
} from '../../MultiInstrumentModal.ts';
import type { ParsedSamplerPreset } from '../../../core/import/rawSamplerParsers.ts';
import { applyInspectionError, applyPreflightResult } from './inspectionState.ts';
import type { ImportModalHost } from './types.ts';

export interface ProgramPickerInput {
  fileName: string;
  format: MultiInstrumentContainerFormat;
  items: MultiInstrumentItem[];
  /** Parsea el programa elegido por su id de contenedor. */
  selectProgram: (programId: string) => Promise<ParsedSamplerPreset>;
  /** Contenedor completo que se enviará al Batch Processor. */
  batchFile: { name: string; buffer: ArrayBuffer };
}

export function openProgramPicker(host: ImportModalHost, input: ProgramPickerInput): void {
  host.isInspecting = false;
  host.render();

  new MultiInstrumentModal().open({
    fileName: input.fileName,
    format: input.format,
    items: input.items,
    onSelect: (chosen) => {
      void (async () => {
        try {
          host.isInspecting = true;
          host.render();
          const preset = await input.selectProgram(chosen.id);
          applyPreflightResult(
            host,
            preset,
            host.context.importers.analyzeImportPreflight(
              preset,
              host.context.getCurrentWorkingMode()
            )
          );
          host.isInspecting = false;
          host.render();
        } catch (err) {
          applyInspectionError(host, err);
        }
      })();
    },
    onProcessBatch: () => {
      host.close();
      if (host.context.onOpenBatchProcessorWithFiles) {
        host.context.onOpenBatchProcessorWithFiles([input.batchFile], input.batchFile.name);
      } else {
        host.context.onOpenBatchProcessor?.();
      }
    },
  });
}
