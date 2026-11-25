// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Phase 37.3: Drum Machine Hit-Name Map Parser
//
// Parses and exports drum-machine hit maps in 3 user-friendly formats:
//   1. Plain Text / CSV (`.txt`, `.csv`)
//   2. Structured JSON (`.json`)
//   3. Human YAML (`.yaml`, `.yml`)
// Also provides factory presets (GM Standard, Roland TR-808/909, Akai MPC,
// Elektron Digitakt/Syntakt), deterministic Regex manual-text extractor
// (with optional Cloud BYOK LLM enhancement), and downloadable templates +
// technical specification for the user.
//
// Fachada: la implementación vive en ./drumMap/ (oleada 2W); la API pública
// se re-exporta igual que antes.
// ─────────────────────────────────────────────────────────

export * from './drumMap/index.ts';
