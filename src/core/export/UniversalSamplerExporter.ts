// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Sampler → SoundFont 2 (.sf2) write/export path
// Single src entry point for turning a parsed universal sampler preset into
// an SF2 archive, reusing the shared exporter as the source of truth.
// ─────────────────────────────────────────────────────────

import type { ParsedSamplerPreset } from '../import/rawSamplerParsers.ts';
import {
  parsedSamplerPresetToUniversalInstrument,
  exportUniversalSamplerInstrument,
} from '@abdsynths/shared/formats/sampler';

export {
  parsedSamplerPresetToUniversalInstrument,
  exportUniversalSamplerInstrument,
} from '@abdsynths/shared/formats/sampler';

/**
 * Writes a parsed universal sampler preset to an SF2 archive (Uint8Array).
 * Re-importing the result with `parseUniversalSamplerInstrument` must recover
 * the same zones and audio buffers (round-trip contract).
 */
export async function exportParsedSamplerPresetToSf2(
  preset: ParsedSamplerPreset
): Promise<Uint8Array> {
  const instrument = parsedSamplerPresetToUniversalInstrument(preset);
  const result = await exportUniversalSamplerInstrument(instrument, {
    format: 'sf2',
    resolution: 'pcm16',
    sampleRate: 'original',
    normalization: 'none',
    layout: 'monolithic',
    bankName: preset.presetName || 'Exported',
  });
  return result.data;
}
