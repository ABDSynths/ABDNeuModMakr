// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Universal Smart Import Modal (Fase 18.8)
//
// Public barrel. Lifecycle orchestrator + views/events live under
// `src/ui/import/universal/*` (P2.3 Oleada 2E).
//
// Unified entry point for importing:
//   - Audio Files: .wav, .aif, .aiff, .flac
//   - Multisample Banks: SoundFont 2 (.sf2), SFZ (.sfz),
//     Decent Sampler (.dspreset), Native Instruments Kontakt (.nki),
//     Steinberg HALion (.vstpreset), Bitwig Studio (.multisample), and .zip packs
//   - Slices & Loops: ReCycle (.rx2, .rex, .rcy), CUE Sheets, and Linear Sample Chains
//
// Features an interactive Preflight Window for Incompatibilities
// with live adaptation options before injecting into session.
// ─────────────────────────────────────────────────────────

export type { UniversalImportBankPayload } from '../core/import/presetPropagation.ts';
export type { UniversalImportModalContext } from './import/universal/types.ts';
export { UniversalImportModal } from './import/universal/modal.ts';
