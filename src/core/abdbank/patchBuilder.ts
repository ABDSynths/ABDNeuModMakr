// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Tone and Drum Kit Patch Builder
// ─────────────────────────────────────────────────────────

import type {
  CanonicalBankBuildOptions,
  McxDrumKeySlot,
  McxDrumKitPatch,
  McxPartialConfig,
  McxTonePatch,
  McxWaveDescriptor,
} from './types.ts';
import { resolveHartmannCategory } from './taxonomy.ts';

export function buildTonePatches(
  wavePool: readonly McxWaveDescriptor[],
  options: CanonicalBankBuildOptions
): McxTonePatch[] {
  if (options.isDrumKit) return [];

  const cat = resolveHartmannCategory(options.categoryId ?? options.category);
  const tones: McxTonePatch[] = [];

  // Group waves into sets of up to 4 partials
  const chunkSize = 4;
  const numTones = Math.max(1, Math.ceil(wavePool.length / chunkSize));

  for (let t = 0; t < numTones; t++) {
    const toneId = `tone_${String(t + 1).padStart(3, '0')}`;
    const slice = wavePool.slice(t * chunkSize, (t + 1) * chunkSize);
    const partials: McxPartialConfig[] = [];

    slice.forEach((wave, pIdx) => {
      partials.push({
        slot: (pIdx + 1) as 1 | 2 | 3 | 4,
        enabled: true,
        sourceKind: wave.sourceKind,
        waveId: wave.id,
        levelDb: 0,
        pan: 0,
        velLo: 1,
        velHi: 127,
        filterModel: 'roland_tc6116_tvf',
        cutoffHz: 16000,
        resonance: 0.1,
      });
    });

    if (partials.length === 0) {
      partials.push({
        slot: 1,
        enabled: true,
        sourceKind: 'va_osc',
        vaShape: 'saw',
        cutoffHz: 16000,
        resonance: 0.2,
      });
    }

    const toneName = numTones === 1 ? options.bankName : `${options.bankName} ${t + 1}`;

    tones.push({
      id: toneId,
      name: toneName,
      category: cat.name,
      structureMode: 'parallel',
      outputCharacter: 'rompler_16bit_32k',
      partials,
    });
  }

  return tones;
}

export function buildDrumKitPatches(
  wavePool: readonly McxWaveDescriptor[],
  options: CanonicalBankBuildOptions,
  sampleSlots?: readonly { name: string; midiNote?: number; muteGroup?: number }[]
): McxDrumKitPatch[] {
  if (!options.isDrumKit) return [];

  const slots: McxDrumKeySlot[] = [];
  const baseNote = 36; // C2 general MIDI kick

  wavePool.forEach((wave, idx) => {
    const slotInfo = sampleSlots?.find((s) => s.name === wave.name);
    const midiNote = slotInfo?.midiNote ?? (baseNote + idx);
    const muteGroup = slotInfo?.muteGroup ?? 0;

    slots.push({
      midiNote,
      name: wave.name,
      toneId: wave.id,
      muteGroup,
      triggerMode: wave.playMode === 'forward' ? 'gated' : 'one_shot',
      cutoffHzOverride: 14000,
      level: 1.0,
      pan: 0,
    });
  });

  return [
    {
      id: 'kit_001',
      name: options.bankName,
      drumMapMode: options.drumMapMode || 'roland_gs_mc',
      slots,
    },
  ];
}
