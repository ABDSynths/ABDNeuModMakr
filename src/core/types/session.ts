// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Sesión, modelo generado y banco
// ─────────────────────────────────────────────────────────

import type { ModelSlot, TargetFormat, Zone } from './primitives.ts';
import type {
  ExtendedRegion,
  SfzIntrospectionReport,
  SynthArticulationConfig,
} from './shared.ts';
import type { ProcessConfig } from './processConfig.ts';
import type { ModelProvenance } from './capsule.ts';
import type { SampleProcessingFlags } from './aiAssistance.ts';
import type { ZoneAnalysisSummary } from './analysis.ts';

/**
 * A session — the top-level container for a MODELmaker editing session.
 * Contains zones + process config + metadata + optional extended regions & articulation.
 */
export interface Session {
  id: string;
  name: string;
  zones: Zone[];
  extendedRegions?: ExtendedRegion[];
  articulation?: SynthArticulationConfig;
  sfzIntrospection?: SfzIntrospectionReport;
  detectedInstrumentCategory?: string;
  provenance?: ModelProvenance;
  /** Per-sample ledger of pre-DSP restoration/conditioning operations already applied */
  sampleProcessingFlags?: Record<string, SampleProcessingFlags>;
  processConfig: ProcessConfig;
  dirty: boolean;
  /** Modern slug identifier for AxionikDB (e.g. 'grand-piano-steinway') */
  axionikSlug?: string;
  createdAt: string;
  modifiedAt: string;
}

/**
 * A generated model — the output of the Process step.
 */
export interface GeneratedModel {
  slot: ModelSlot;
  name: string;
  /** Modern slug identifier for AxionikDB (e.g. 'grand-piano-steinway') */
  slug?: string;
  zoneCount: number;
  complexity: number;
  parameterSet: number;
  createdAt: string;
  path: string;                // where the model files live
  targetFormat?: TargetFormat;
  zonesAnalysis?: ZoneAnalysisSummary[];
  neuronikModelJson?: string;
  provenance?: ModelProvenance;
  /** Fase 14: Optional `.webp` cover data URL for Extended models */
  coverWebpDataUrl?: string;
  /** Fase 23: Sub-library folder name in AxionikDB / hierarchical banks */
  sublibrary?: string;
  /** Fase 23: Ordinal sorting index within sub-library */
  sublibraryOrdinal?: number;
}

/**
 * Fase 23 — Hierarchical sub-library descriptor.
 */
export interface SublibraryInfo {
  name: string;
  description?: string;
  order: number;
  modelCount: number;
  isDefault?: boolean;
}

/**
 * A sound preset entry in the bank (from NeuronDB).
 */
export interface SoundPreset {
  slot: number;                // 0..511
  name: string;
  modelIndex: ModelSlot;
  category: string;
  parameterCount: number;
}

/**
 * Bank summary — aggregate view of models + presets.
 */
export interface BankSummary {
  models: GeneratedModel[];
  presets: SoundPreset[];
  totalModels: number;
  totalPresets: number;
}
