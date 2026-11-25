// ─────────────────────────────────────────────────────────
// SettingsModal — presets rapidos del panel IA
// ─────────────────────────────────────────────────────────

import type { UnifiedAiPresetDescriptor } from '@abdsynths/shared/components/copilot';

export function buildPresets(es: boolean): UnifiedAiPresetDescriptor[] {
  return [
    {
      id: 'pure-dsp',
      label: es ? '100% DSP Puro (IA Off)' : '100% Pure DSP (AI Off)',
      apply: () => ({
        enabled: false,
        tasks: {
          masterWave: 'dsp',
          separation: 'dsp',
          loopExpansion: 'dsp',
          classifier: 'dsp',
          denoise: 'dsp',
          pitchAndSlicer: 'dsp',
          deEsser: 'dsp',
          coverArtwork: 'procedural',
        },
      }),
    },
    {
      id: 'cloud-assisted',
      label: es ? 'DSP + Cloud BYOK Real' : 'DSP + Real Cloud BYOK',
      apply: () => ({
        enabled: true,
        tasks: {
          masterWave: 'ai',
          separation: 'dsp',
          loopExpansion: 'ai',
          classifier: 'ai',
          denoise: 'dsp',
          pitchAndSlicer: 'dsp',
          deEsser: 'dsp',
          coverArtwork: 'cloud-ai',
        },
      }),
    },
  ];
}
