import {
  FACTORY_DRUM_MAP_PRESETS,
  extractDrumMapFromManualTextDeterministic,
  parseDrumHitMapFile,
} from '../../../core/autoSampler/drumMapParser.ts';
import { downloadBlob } from '../../download.ts';
import { toast } from '../../notify.ts';
import type { RecorderContext } from '../types.ts';

const DRUM_TEMPLATE_TXT =
  '36, Kick Drum\n38, Snare Acoustic\n42, Closed Hi-Hat, 1\n46, Open Hi-Hat, 1\n';
const DRUM_TEMPLATE_YAML =
  'kitName: Custom Drum Kit\nhits:\n  - note: 36\n    name: Kick Drum\n  - note: 38\n    name: Snare Acoustic\n  - note: 42\n    name: Closed Hi-Hat\n    muteGroup: 1\n  - note: 46\n    name: Open Hi-Hat\n    muteGroup: 1\n';

export function bindDeckDrumAndPostEvents(
  ctx: RecorderContext,
  card: HTMLElement,
  hooks: { rebuildSchedule: () => void; rerenderDeck: () => void; rerenderGrid: () => void }
): void {
  card.querySelector('#as-drum-preset')?.addEventListener('change', (e) => {
    const key = (e.target as HTMLSelectElement).value;
    if (key && FACTORY_DRUM_MAP_PRESETS[key]) {
      ctx.state.autoSamplerConfig.drumMap = FACTORY_DRUM_MAP_PRESETS[key];
      hooks.rebuildSchedule();
    }
  });

  card.querySelector<HTMLInputElement>('#as-drum-file-inp')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    void file.text().then((txt) => {
      const parsed = parseDrumHitMapFile(txt, file.name);
      if (parsed.hits.length === 0) {
        toast(`Could not parse any valid MIDI drum hits from "${file.name}".`, 'warning');
        return;
      }
      ctx.state.autoSamplerConfig.drumMap = parsed;
      toast(`Loaded drum map "${parsed.kitName}" (${parsed.hits.length} hits).`, 'success');
      hooks.rebuildSchedule();
    });
  });

  card.querySelector('#btn-as-paste-manual')?.addEventListener('click', () => {
    ctx.state.showManualExtractorPanel = !ctx.state.showManualExtractorPanel;
    hooks.rerenderDeck();
  });

  card.querySelector('#btn-as-drum-spec')?.addEventListener('click', () => {
    ctx.state.showDrumHelpPanel = !ctx.state.showDrumHelpPanel;
    hooks.rerenderDeck();
  });

  card.querySelector('#btn-as-run-manual-extract')?.addEventListener('click', () => {
    const ta = card.querySelector<HTMLTextAreaElement>('#as-manual-raw-text');
    const parsed = extractDrumMapFromManualTextDeterministic(
      ta?.value ?? '',
      'Extracted Manual Kit'
    );
    if (parsed.hits.length === 0) {
      toast('No valid note/name pairs found in text.', 'warning');
      return;
    }
    ctx.state.autoSamplerConfig.drumMap = parsed;
    ctx.state.showManualExtractorPanel = false;
    toast(`Extracted ${parsed.hits.length} drum hits from manual text.`, 'success');
    hooks.rebuildSchedule();
  });

  card.querySelectorAll<HTMLButtonElement>('[data-dl-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.getAttribute('data-dl-template');
      if (fmt === 'txt') {
        downloadBlob(new Blob([DRUM_TEMPLATE_TXT], { type: 'text/plain' }), 'drum-map-template.txt');
      } else if (fmt === 'json') {
        const json = JSON.stringify(
          {
            kitName: 'Custom Drum Kit',
            defaultVelocities: [70, 120],
            hits: [
              { note: 36, name: 'Kick Drum' },
              { note: 38, name: 'Snare Acoustic' },
              { note: 42, name: 'Closed Hi-Hat', muteGroup: 1 },
              { note: 46, name: 'Open Hi-Hat', muteGroup: 1 },
            ],
          },
          null,
          2
        );
        downloadBlob(new Blob([json], { type: 'application/json' }), 'drum-map-template.json');
      } else if (fmt === 'yaml') {
        downloadBlob(new Blob([DRUM_TEMPLATE_YAML], { type: 'text/yaml' }), 'drum-map-template.yaml');
      }
    });
  });

  card.querySelector('#as-chk-clean')?.addEventListener('change', (e) => {
    ctx.state.autoSamplerConfig.cleanBeforeSlice = (e.target as HTMLInputElement).checked;
  });
  card.querySelector('#as-chk-autoloop')?.addEventListener('change', (e) => {
    ctx.state.autoSamplerConfig.autoLoopSustained = (e.target as HTMLInputElement).checked;
  });
  card.querySelector('#as-chk-detune')?.addEventListener('change', (e) => {
    ctx.state.autoSamplerConfig.autoCompensateAnalogDetune = (e.target as HTMLInputElement).checked;
  });

  card.querySelector('#btn-as-resume')?.addEventListener('click', () => {
    const st = ctx.getSelectedTake();
    void ctx.runAutoSamplerSweep({ resumeTakeId: st?.id });
  });

  card.querySelector('#as-rescue-offset')?.addEventListener('change', (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    if (Number.isFinite(val)) {
      ctx.state.autoSamplerConfig.extraLatencyOffsetMs = Math.max(-500, Math.min(500, val));
    }
  });

  card.querySelector('#btn-as-reparse')?.addEventListener('click', () => {
    const st = ctx.getSelectedTake();
    if (!st?.manifest) return;
    const out = ctx.runAutoSamplerPostProcessOnTake(st);
    if (out) {
      toast(
        `Re-sliced "${st.name}" with offset ${ctx.state.autoSamplerConfig.extraLatencyOffsetMs} ms: ${out.slicerResult.slices.length} slices ready.`,
        'success'
      );
      ctx.renderTakeInspector();
      hooks.rerenderGrid();
    }
  });
}
