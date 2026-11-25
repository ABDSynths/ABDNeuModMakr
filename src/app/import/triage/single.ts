// ─────────────────────────────────────────────────────────
// Triage — despacho de una entidad seleccionada (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { toast } from '../../../ui/notify';
import type { DiscoveredSamplerItem } from '../../../formats/MultiAssetDiscovery.ts';
import { importDeducedAudioDirectoryOrPrompt } from '../directoryImport.ts';
import {
  isTriageAudioItem,
  resolveTriageItemFiles,
  type TriageExpandedFile,
} from '../../triageGate.ts';
import type { TriageOpsContext } from '../types.ts';
import { importTriageDefinition } from './definitionSingle.ts';
import { importSf2TriageItem } from './sf2Single.ts';
import { importSfzTriageItem } from './sfzSingle.ts';

export async function importTriageSingle(
  ui: TriageOpsContext,
  item: DiscoveredSamplerItem,
  byPath: Map<string, TriageExpandedFile>,
  sourceLabel: string,
  audioMode: 'samples' | 'by-name',
  preferredKind: 'audio' | 'model'
): Promise<void> {
  const files = resolveTriageItemFiles(item, byPath);
  if (files.length === 0) {
    toast(`Could not locate "${item.name}" data — import it with Universal Import (Ctrl+I).`, 'warning');
    return;
  }
  if (isTriageAudioItem(files)) {
    await importDeducedAudioDirectoryOrPrompt(ui,
      files.map((f) => ({
        path: f.name,
        name: f.name.split('/').pop() ?? f.name,
        buffer: f.buffer,
      })),
      item.name || sourceLabel,
      audioMode,
      `${sourceLabel} (triage)`
    );
    return;
  }
  const primaryBase = (item.primaryFilePath.split('/').pop() ?? '').toLowerCase();
  if (primaryBase.endsWith('.sf2')) {
    await importSf2TriageItem(ui, item, files, sourceLabel, audioMode, preferredKind);
    return;
  }
  if (primaryBase.endsWith('.sfz')) {
    await importSfzTriageItem(ui, item, files, sourceLabel);
    return;
  }
  if (await importTriageDefinition(ui, item, byPath, sourceLabel)) return;

  toast(
    `"${item.name}" (${item.formatLabel}) goes through Batch or Universal Import (Ctrl+I) — direct session load here supports audio packs and SF2.`,
    'warning'
  );
}
