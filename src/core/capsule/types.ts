// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Time Capsule (Fase 9) public contracts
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

import type {
  CapsuleLayerId,
  ExtendedRegion,
  ModelProvenance,
  ProcessConfig,
  ProvenanceStep,
  SynthArticulationConfig,
  TimeCapsuleManifest,
  Zone,
} from '../types.ts';
import type { ZoneBinaryPair } from '../dsp/PipelineRunner.ts';
import type {
  LegacyOriginalSampleRecord,
  LegacyOriginalSlotBundle,
} from '../storage/NeuronAssetStore.ts';
import type { AxionikExpandedModel } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import type { ZipEntryInput } from '@abdsynths/shared/formats/neuron';

export const ALL_CAPSULE_LAYERS: readonly CapsuleLayerId[] = [
  '01_raw_source',
  '02_legacy_original',
  '03_enhanced_audio',
  '04_classic_enhanced',
  '05_extended_model',
];

export interface TimeCapsuleBuildInput {
  slot: number;
  modelName: string;
  processConfig: ProcessConfig;
  zones: Zone[];
  extendedRegions?: ExtendedRegion[];
  articulation?: SynthArticulationConfig;
  detectedInstrumentCategory?: string;
  /** Layer 01: Unaltered raw audio samples (`sampleName` -> `ArrayBuffer`) */
  rawSourceSamples?: ReadonlyMap<string, ArrayBuffer>;
  /** Layer 02: Untouched factory `.model` bundle (if model originated from legacy `.model`) */
  legacyOriginalBundle?: LegacyOriginalSlotBundle;
  /** Layer 03: Promoted/regenerated 24-bit / 96.000 Hz Master Wave samples (`sampleName` -> `ArrayBuffer`) */
  enhancedAudioSamples?: ReadonlyMap<string, ArrayBuffer>;
  /** Layer 04: Classic-compatible `.scape` / `.sphere` binary pairs for active zones */
  classicEnhancedBinaries?: ZoneBinaryPair[];
  mapScriptVersion?: {
    major: number;
    minor: number;
    build: number;
    lineEnding?: '\r\n' | '\n';
  };
  /** Layer 05: High-resolution `.nmmodel` Float32 JSON string */
  neuronikModelJson?: string;
  /**
   * Fase 11.5: Axionik Expanded Model v2 document (object or pre-serialized
   * JSON). When present it is stored as
   * `05_extended_model/axionik-expanded.json`; absent by default so existing
   * capsules are byte-identical.
   */
  expandedModelV2?: AxionikExpandedModel | string;
  /** Optional safe parameter overrides for `Sounds/<NNN>.sound/sound.script` */
  soundParameterOverrides?: Record<string, number>;
  /** Previous provenance record (to preserve `createdAt`, `reprocessCount`, and `history`) */
  previousProvenance?: ModelProvenance;
  /** Optional new lineage step to append */
  appendStep?: ProvenanceStep;
  /** Include top-level `Models/`, `Sounds/`, `Modern/`, `Samples/` compatibility paths (default true) */
  includeTopLevelCompatibility?: boolean;
}

export interface BuiltTimeCapsule {
  entries: ZipEntryInput[];
  manifest: TimeCapsuleManifest;
  provenance: ModelProvenance;
}

export interface ExtractedTimeCapsule {
  isTimeCapsule: boolean;
  manifest: TimeCapsuleManifest | null;
  provenance: ModelProvenance | null;
  rawSourceSamples: Map<string, ArrayBuffer>;
  legacyOriginalFiles: { name: string; data: Uint8Array }[];
  enhancedAudioSamples: Map<string, ArrayBuffer>;
  classicEnhancedFiles: { name: string; data: Uint8Array }[];
  extendedModelJson: string | null;
  /** Fase 11.5: `05_extended_model/axionik-expanded.json` text if present */
  expandedModelV2Json: string | null;
  /** Fase 14: Extracted `05_extended_model/cover.webp` binary if present */
  coverWebpBytes: Uint8Array | null;
  /** Top-level compatibility files (or synthesizable fallback files from 04_classic_enhanced / 02_legacy_original) for `parseModelFileSet` */
  modelParseFiles: { name: string; data: Uint8Array }[];
  /** S6.7m: todos los ficheros tras la expansión recursiva acotada (fallback ya expandido, sin `.zip` crudos) */
  expandedFiles: { name: string; data: Uint8Array }[];
}

export type PurestZoneSource =
  | {
      sourceLayer: '01_raw_source';
      rawSampleName: string;
      rawBuffer: ArrayBuffer;
    }
  | {
      sourceLayer: '02_legacy_original';
      sampleName: string;
      legacyRecord: LegacyOriginalSampleRecord;
    }
  | {
      sourceLayer: '01_raw_source';
      rawSampleName: string;
      rawBuffer: ArrayBuffer;
      fallbackFromActiveBuffer: true;
    };
