// ─────────────────────────────────────────────────────────
// Triage — importación de una entidad SF2 seleccionada (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { withLoading } from '../../../ui/LoadingModal';
import { toast } from '../../../ui/notify';
import type { DiscoveredSamplerItem } from '../../../formats/MultiAssetDiscovery.ts';
import type { TriageExpandedFile } from '../../triageGate.ts';
import type { TriageOpsContext } from '../types.ts';

export async function importSf2TriageItem(
  ui: TriageOpsContext,
  item: DiscoveredSamplerItem,
  files: TriageExpandedFile[],
  sourceLabel: string,
  audioMode: 'samples' | 'by-name',
  preferredKind: 'audio' | 'model'
): Promise<void> {
  const primary = files.find((f) => f.name.toLowerCase().endsWith('.sf2')) ?? files[0];
  const base = primary.name.split('/').pop() ?? primary.name;
  const subIndex = item.subIndex;
  try {
    if (typeof subIndex === 'number') {
      await withLoading(
        'IMPORTING SOUNDFONT (.SF2)...',
        `Processing "${base}" (Preset: "${item.name}"), decoding PCM samples and mapping layers...`,
        async () => {
          const session = await ui.ctx.core.importSf2Buffer(primary.buffer, subIndex);
          ui.ctx.session = session;
          ui.ctx.selectedZoneId = session.zones[0]?.id || null;
          ui.ctx.log(
            `${sourceLabel} (triage): imported SF2 "${base}" -> preset "${session.name}" (${session.extendedRegions?.length ?? 0} regions, ${session.zones.length} classic zones).`
          );
          ui.ctx.refresh();
        }
      );
      return;
    }
    const dt = new DataTransfer();
    dt.items.add(new File([primary.buffer], base));
    await ui.importMixedFilesOrZip(dt.files, preferredKind, audioMode, `${sourceLabel} (triage)`);
  } catch (err) {
    toast(`Failed to load "${item.name}": ${err instanceof Error ? err.message : String(err)}`, 'error');
  }
}
