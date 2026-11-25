// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — E-mu Emax / Emax II detector public entry point
//
// Stable import path for the detector API. Implementation is split into
// `Emax2Layout` (binary layout), `Emax2Core` (validation/detection) and
// `Emax2Zones` (sample directory and preset zones) to keep every module
// under the project's 500-line ceiling.
// ─────────────────────────────────────────────────────────

export * from './Emax2Zones.ts';
