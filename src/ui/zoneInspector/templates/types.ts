// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Inspector Template Types & Dependencies
// ─────────────────────────────────────────────────────────

import type {
  AcousticClassificationResult,
  AssetStoreDiagnostics,
  AutoLoopAlgorithm,
  CommonPlaybackDefaults,
  ExtendedModelMetadata,
  KeyMappingMode,
  MasterWaveConfig,
  ModelProvenance,
  SynthArticulationConfig,
  ZoneLoopEditorData,
} from '../../../core/types.ts';

/** Shared table options: view mode + audition highlight. */
export interface ZoneTableTemplateOptions {
  keyMappingMode: KeyMappingMode;
  playingRowId: string | null;
}

export interface GmDrumOptionItem {
  id: string;
  index: number;
  rootKey: number;
}

export interface ZoneSampleFormatSummary {
  sampleName: string;
  sampleRate: number;
  bitsPerSample: number;
  numChannels: number;
  durationSec: number;
  totalFrames?: number;
  byteSize?: number;
  loopStart: number;
  loopEnd: number;
}

/** Resolved data + UI prefs for the region loop editor section. */
export interface RegionLoopTemplateDeps {
  getCommonPlayback: () => CommonPlaybackDefaults | undefined;
  getArticulation: () => SynthArticulationConfig | undefined;
  getZoneClassification: (zoneId: string) => AcousticClassificationResult | undefined;
  getDetectedCategory: () => string | undefined;
  getZoneSampleFormatInfo: (zoneId?: string, regionId?: string) => ZoneSampleFormatSummary | null | undefined;
  isAuditionPlaying: () => boolean;
  getLoopData: (zoneId?: string, regionId?: string) => ZoneLoopEditorData | null;
  snapZeroCrossing: boolean;
  selectedAlgo: AutoLoopAlgorithm;
}

export type ModelSubTab = 'common-playback' | 'articulation' | 'master' | 'capsule' | 'metadata';

/** Resolved data for the model common/global settings section. */
export interface ModelCommonTemplateDeps {
  activeModelSubTab: ModelSubTab;
  getArticulation: () => SynthArticulationConfig | undefined;
  getCommonPlayback: () => CommonPlaybackDefaults | undefined;
  getAssetStoreDiagnostics: () => AssetStoreDiagnostics | undefined;
  getMasterWaveConfig: () => MasterWaveConfig | undefined;
  getModelProvenance: () => ModelProvenance | null | undefined;
  getExtendedMetadata: () => ExtendedModelMetadata | undefined;
  getZoneSampleFormatInfo: (zoneId?: string, regionId?: string) => ZoneSampleFormatSummary | null | undefined;
  extendedMetadata: ExtendedModelMetadata | undefined;
  metadataHtml: string;
}
