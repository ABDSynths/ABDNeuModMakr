// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 9: 5-Layer Multi-Format Container ("Cápsula del Tiempo")
// & Zero-Generation-Loss ("Anti-Efecto Fotocopia") Lineage Engine
//
// Public barrel. Implementation lives in `src/core/capsule/*` (Oleada 2E).
//
// Canonical 5-Layer Archive Structure:
//   manifest.json
//   provenance.json
//   01_raw_source/        -> Unaltered user/SF2/SFZ WAV/AIFF samples + native_map.json
//   02_legacy_original/   -> Untouched factory NeuronDB MName, map.script, %06d.scape/.sphere
//   03_enhanced_audio/    -> 24-bit / 96.000 Hz Master Wave WAVs (regenerated or promoted)
//   04_classic_enhanced/  -> Classic-compatible MName, map.script, %06d.scape/.sphere
//   05_extended_model/    -> High-res Float32 model.nmmodel + extended_map.json
// ─────────────────────────────────────────────────────────

export {
  ALL_CAPSULE_LAYERS,
  type BuiltTimeCapsule,
  type ExtractedTimeCapsule,
  type PurestZoneSource,
  type TimeCapsuleBuildInput,
} from './capsule/types.ts';
export { buildTimeCapsuleEntries } from './capsule/capsuleBuild.ts';
export { buildTimeCapsuleZipArchive } from './capsule/zipArchive.ts';
export { extractTimeCapsuleFromFiles } from './capsule/capsuleExtract.ts';
export { resolvePurestSourceForSample } from './capsule/purestSource.ts';
