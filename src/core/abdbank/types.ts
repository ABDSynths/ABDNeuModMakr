// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Pure .abdbank Domain Types (v1.0.0)
// Canonical Structured Rompler & De-Baked Soundbank Contract
// ─────────────────────────────────────────────────────────

export type {
  AbdStructuredRomplerBank,
  McxDeBakeProvenance,
  McxDrumKeySlot,
  McxDrumKitPatch,
  McxEnv4T4L,
  McxFilterModel,
  McxOutputCharacter,
  McxPartialConfig,
  McxPlayMode,
  McxStructureMode,
  McxTonePatch,
  McxWaveDescriptor,
  McxWaveSourceKind,
} from '@abdsynths/shared/contracts/abdStructuredRompler.ts';

export {
  ABD_STRUCTURED_ROMPLER_CONTRACT_VERSION,
  ABD_STRUCTURED_ROMPLER_FORMAT_ID,
} from '@abdsynths/shared/contracts/abdStructuredRompler.ts';

export type AbdbankDrumMapMode =
  | 'gm_standard'
  | 'roland_gs_mc'
  | 'yamaha_xg_xs'
  | 'korg_ai2_n5'
  | 'hardware_native'
  | 'proprietary_custom';

export interface CanonicalBankBuildOptions {
  bankName: string;
  bankId?: string;
  author?: string;
  targetHardwareFamily?: string;
  isDrumKit?: boolean;
  drumMapMode?: AbdbankDrumMapMode;
  categoryId?: number;
  category?: string;
  /**
   * Extensión data-only del manifiesto (p. ej. el bloque `akaiS56`). La forma
   * de función recibe el mapa sampleName -> waveId calculado por el builder,
   * para que el emisor pueda referirse a las olas deduplicadas sin volver a
   * hash-ears. No altera las claves canónicas v1.0.0.
   */
  manifestExtra?:
    | Record<string, unknown>
    | ((ctx: { sampleNameToWaveId: Map<string, string> }) => Record<string, unknown>);
}

export interface AbdbankSampleEntry {
  name: string;
  data: Uint8Array;
  rootKey?: number;
  detuneCents?: number;
  loopMode?: 'no_loop' | 'loop_continuous' | 'loop_sustain';
  loopStart?: number;
  loopEnd?: number;
  channels?: number;
  sampleRate?: number;
  lowKey?: number;
  highKey?: number;
  lowVelocity?: number;
  highVelocity?: number;
  volumeDb?: number;
  pan?: number;
  muteGroup?: number;
}

export interface AbdbankValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    wavePoolCount: number;
    tonesCount: number;
    drumKitsCount: number;
    manifestBytes: number;
    totalZipBytes: number;
  };
}

export interface AbdbankInspectionSummary {
  bankName: string;
  bankId?: string;
  author?: string;
  schemaVersion: string;
  formatId: string;
  targetHardwareFamily?: string;
  wavePoolCount: number;
  tonesCount: number;
  drumKitsCount: number;
  tones: Array<{ id: string; name: string; category?: string; partialsCount: number }>;
  drumKits: Array<{ id: string; name: string; slotCount: number }>;
  sampleFiles: string[];
}
