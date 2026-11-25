// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Multi-Format Sampler Parsers (Fase 18.8)
// Re-exported from @abdsynths/shared/formats/sampler as single source of truth.
// The capped gates live under `./rawSampler/`; this file keeps their API.
// ─────────────────────────────────────────────────────────

export * from '@abdsynths/shared/formats/sampler/rawSamplerParsers.ts';

export {
  MAX_SAMPLER_DEFINITION_TEXT_BYTES,
  MAX_SAMPLER_PRESET_REGIONS,
  listZipSamplerProgramsCapped,
  parseUniversalSamplerCapped,
} from './rawSampler/index.ts';
