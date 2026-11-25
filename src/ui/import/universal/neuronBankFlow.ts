// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Import: Hartmann Neuron / Neuronik bank flow
// (Fase 35.1)
// ─────────────────────────────────────────────────────────

import { applyPreflightResult } from './inspectionState.ts';
import { openProgramPicker } from './programPicker.ts';
import type { ImportModalHost } from './types.ts';

export async function handleNeuronBankInput(
  host: ImportModalHost,
  filename: string,
  buffer: ArrayBuffer,
  allFiles: FileList | File[],
  primaryFile: File
): Promise<void> {
  const importers = host.context.importers;

  // A sibling multi-model archive selected with the bank is the real container
  let zipFileName = filename;
  let zipBuffer = buffer;
  const zipFileCandidate = Array.from(allFiles).find((f) =>
    /\.(zip|nmpack|model|axpreset)$/i.test(f.name)
  );
  if (zipFileCandidate && zipFileCandidate !== primaryFile) {
    zipFileName = zipFileCandidate.name;
    zipBuffer = await zipFileCandidate.arrayBuffer();
  }

  const neuronModels = await importers.listNeuronBankModels(zipFileName, zipBuffer);
  if (neuronModels.length > 1) {
    openProgramPicker(host, {
      fileName: zipFileName,
      format: 'zip',
      items: neuronModels.map((m) => ({
        id: m.id,
        index: m.index,
        name: m.name,
        regionCount: m.regionCount,
        detail: m.detail,
      })),
      selectProgram: (programId) =>
        importers.parseNeuronBankOrModelToPreset(zipFileName, zipBuffer, undefined, programId),
      batchFile: { name: zipFileName, buffer: zipBuffer },
    });
    return;
  }

  const extraEntries: { name: string; data: Uint8Array }[] = [];
  if (allFiles.length > 1) {
    for (const f of Array.from(allFiles)) {
      extraEntries.push({
        name: f.name,
        data: new Uint8Array(await f.arrayBuffer()),
      });
    }
  }
  const neuronPreset = await importers.parseNeuronBankOrModelToPreset(
    filename,
    buffer,
    extraEntries.length > 0 ? extraEntries : undefined
  );
  applyPreflightResult(
    host,
    neuronPreset,
    importers.analyzeImportPreflight(neuronPreset, host.context.getCurrentWorkingMode())
  );
  host.isInspecting = false;
  host.render();
}
