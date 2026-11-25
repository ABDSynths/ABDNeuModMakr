// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Fase 11.5: Axionik Expanded Model v2 Writer + Preflight
// Barrel público modularizado bajo `./expandedModel/*` (P2.3 Oleada 2C)
// ─────────────────────────────────────────────────────────

export {
  deriveRequiredCaps,
  preflightExpandedModelForAxionik,
  type AxionikEngineProfile,
  type ExpandedAxionikPreflightReport,
  type RequiredCapsSource,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
export {
  EXPANDED_MODEL_V2_CAPSULE_PATH,
  type ExpandedModelWriterInput,
  type ExpandedSpectralSource,
} from './expandedModel/types.ts';
export { deriveResonatorShapersFromDescriptors } from './expandedModel/shapersAndBark.ts';
export { buildSpectralModel } from './expandedModel/spectralModelBuilder.ts';
export {
  buildAxionikExpandedModel,
  serializeExpandedModel,
} from './expandedModel/buildExpandedModel.ts';
