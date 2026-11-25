// ─────────────────────────────────────────────────────────
// Drum map parser — barrel interno (oleada 2W)
// ─────────────────────────────────────────────────────────
export type { DrumMapHitEntry, ParsedDrumHitMap } from './types.ts';
export { resolveMidiNoteToken } from './noteTokens.ts';
export { parseDrumHitMapFile } from './parseFile.ts';
export { extractDrumMapFromManualTextDeterministic } from './manual.ts';
export { FACTORY_DRUM_MAP_PRESETS } from './presets.ts';
export { getDrumMapFormatSpecificationHelpText } from './helpText.ts';
