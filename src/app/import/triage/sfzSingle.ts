// ─────────────────────────────────────────────────────────
// Triage — importación de una entidad SFZ seleccionada (oleada 2Z)
// ─────────────────────────────────────────────────────────

import { isSupportedAudioFileName } from '@abdsynths/shared/formats/neuron';
import { transcodeAnyAudioToWavBuffer } from '../../../core/dsp/WavDecoder.ts';
import { MAX_SFZ_TEXT_BYTES } from '../../../formats/SfzParser.ts';
import { withLoading } from '../../../ui/LoadingModal';
import { toast } from '../../../ui/notify';
import type { DiscoveredSamplerItem } from '../../../formats/MultiAssetDiscovery.ts';
import type { TriageExpandedFile } from '../../triageGate.ts';
import type { TriageOpsContext } from '../types.ts';

export async function importSfzTriageItem(
  ui: TriageOpsContext,
  item: DiscoveredSamplerItem,
  files: TriageExpandedFile[],
  sourceLabel: string
): Promise<void> {
  const sfzFile =
    files.find((f) => f.name.toLowerCase().endsWith('.sfz')) ?? files[0];
  const companionAudio = files.filter((f) =>
    isSupportedAudioFileName((f.name.split('/').pop() ?? f.name).toLowerCase())
  );
  try {
    await withLoading(
      'IMPORTING SFZ INSTRUMENT...',
      `Decoding opcodes from "${item.name}" and mapping regions...`,
      async () => {
        if (sfzFile.buffer.byteLength > MAX_SFZ_TEXT_BYTES) {
          throw new Error(
            `SFZ file too large (${sfzFile.buffer.byteLength} bytes, max ${MAX_SFZ_TEXT_BYTES})`
          );
        }
        const sfzText = new TextDecoder('utf-8').decode(sfzFile.buffer);
        const normalizedSfzAudio: { name: string; buffer: ArrayBuffer }[] = [];
        for (const af of companionAudio) {
          const baseName = af.name.split('/').pop() ?? af.name;
          const normBuf = await transcodeAnyAudioToWavBuffer(af.buffer, baseName);
          normalizedSfzAudio.push({ name: baseName, buffer: normBuf });
        }
        const sfzTextMap = new Map<string, ArrayBuffer>();
        for (const f of files) {
          const nLower = f.name.replace(/\\/g, '/').toLowerCase();
          if (/\.(sfz|txt|inc|sfzh)$/i.test(nLower)) {
            sfzTextMap.set(nLower, f.buffer);
          }
        }
        const decoder = new TextDecoder('utf-8');
        const session = await ui.ctx.core.importSfzText(
          sfzText,
          sfzFile.name.split('/').pop() ?? sfzFile.name,
          normalizedSfzAudio,
          {
            includeResolver: (includePath: string) => {
              const norm = includePath.replace(/\\/g, '/').toLowerCase();
              const direct = sfzTextMap.get(norm);
              if (direct) return decoder.decode(direct);
              const suffix = `/${norm}`;
              for (const [k, buf] of sfzTextMap.entries()) {
                if (k === norm || k.endsWith(suffix)) return decoder.decode(buf);
              }
              return undefined;
            },
          },
        );
        ui.ctx.session = session;
        ui.ctx.selectedZoneId = session.zones[0]?.id || null;
        ui.ctx.log(
          `${sourceLabel} (triage): imported SFZ "${item.name}" (${session.extendedRegions?.length ?? 0} regions, ${normalizedSfzAudio.length} companion audio file(s)).`
        );
        ui.ctx.refresh();
      }
    );
  } catch (err) {
    toast(
      `Failed to load SFZ "${item.name}": ${err instanceof Error ? err.message : String(err)}`,
      'error'
    );
  }
}
