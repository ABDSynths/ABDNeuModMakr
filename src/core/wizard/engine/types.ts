// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Guided 4-Step Wizard: public contracts
// ─────────────────────────────────────────────────────────

import type { NoiseProfile } from '@abdsynths/shared/dsp/take/takeDsp.ts';
import type { DetectedSlice } from '../../dsp/AudioSlicerEngine.ts';
import type { ExtendedRegion, Zone } from '../../types.ts';

export type MusicianWizardStep = 'material' | 'clean' | 'slice_map' | 'generate_export';

export type WizardSliceRoleChoice = 'auto' | 'drums' | 'melody' | 'single';
export type WizardResolvedRole = 'drums' | 'melody' | 'single';

export interface MusicianWizardDefaults {
  /** Recortar silencios de entrada/salida automáticamente */
  trimSilence: boolean;
  /** Ajustar todos los cortes al cruce por cero (zc-snap) */
  snapZeroCrossing: boolean;
  /** Quitar desplazamiento DC (< 20 Hz) */
  dcBlock: boolean;
  /** Aplicar puerta espectral con la huella de ruido detectada */
  applyNoisePrintDsp: boolean;
  /** Normalizar pico a -1.0 dBFS */
  normalizePeak: boolean;
  /** Nivel objetivo de normalización en dBFS */
  normalizeTargetDbfs: number;
  /** En modo Classic, preparar siempre las 2 capas de velocidad (Low + High Vel) */
  classicTwoVelocityLayers: boolean;
  /** Punto de corte de velocidad por defecto en modo Classic (1..63 / 64..127) */
  classicVelSplit: number;
  /** Extender siempre los extremos a 0..127 para no dejar teclas mudas */
  autoExtendKeybed: boolean;
  /** Pedir siempre consentimiento explícito antes de usar un fallback de IA */
  requireAiFallbackConsent: boolean;
  /** Modo de corte por defecto en el Paso 3: "detectar solo" */
  defaultRoleChoice: WizardSliceRoleChoice;
}

export type WizardMaterialKind = 'raw_audio' | 'mapped_bank';

export interface WizardMaterialInspection {
  kind: WizardMaterialKind;
  canFastTrackToStep4: boolean;
  recommendedNextStep: MusicianWizardStep;
  reasonEs: string;
}

export interface WizardCleanOptions {
  trimSilence?: boolean;
  snapZeroCrossing?: boolean;
  dcBlock?: boolean;
  applyNoisePrintDsp?: boolean;
  normalizePeak?: boolean;
  normalizeTargetDbfs?: number;
  silenceThresholdDb?: number;
}

export interface WizardCleanResult {
  cleanedPcm: Float32Array;
  sampleRate: number;
  noiseProfile: NoiseProfile;
  leadingTrimmedMs: number;
  trailingTrimmedMs: number;
  startFrameSnapped: number;
  endFrameSnapped: number;
  peakBeforeDbfs: number;
  peakAfterDbfs: number;
  rmsAfterDbfs: number;
  durationBeforeSec: number;
  durationAfterSec: number;
}

export interface WizardSliceAndMapOptions {
  /** 'auto' ("Detectar solo" por defecto), 'drums', 'melody', o 'single' */
  roleChoice?: WizardSliceRoleChoice;
  /** Sensibilidad de transitorios 1..100 (por defecto 70) */
  sensitivity?: number;
  /** Ajustar cortes al cruce por cero (por defecto true) */
  snapZeroCrossing?: boolean;
  /** En modo Classic, configurar siempre las 2 capas de velocidad (Low + High Vel) (por defecto true) */
  classicTwoVelocityLayers?: boolean;
  /** Punto de división de velocidad en Classic (por defecto 64) */
  classicVelSplit?: number;
  /** Extender zonas extremas para cubrir 0..127 (por defecto true) */
  autoExtendKeybed?: boolean;
  /** Corrección manual de nota raíz (MIDI 0..127) cuando el material es una nota única ('single') */
  singleRootKeyOverride?: number | null;
  /** Nombre base de la muestra */
  sourceName?: string;
}

export interface WizardAutoDecisionMetrics {
  transientDensityHz: number;
  sustainRatioPct: number;
  activeEventCount: number;
  distinctPitchCount: number;
  crestFactorDb: number;
  detectedF0Hz: number;
  detectedMidiNote: number;
}

export interface WizardMappingResult {
  classicZones: Zone[];
  extendedRegions: ExtendedRegion[];
  audioBuffers: Map<string, ArrayBuffer>;
  slices: DetectedSlice[];
}

export interface WizardSliceAndMapResult extends WizardMappingResult {
  roleChoice: WizardSliceRoleChoice;
  resolvedRole: WizardResolvedRole;
  roleLabelEs: string;
  roleExplanationEs: string;
  /** Explicación transparente de por qué el detector eligió este modo (densidad de transitorios, eventos, sostén, F0) */
  autoDecisionReasonEs: string;
  autoDecisionMetrics: WizardAutoDecisionMetrics;
  detectedCategory: string;
  suggestedParameterSet: number;
  classificationConfidence: number;
  classificationRationale: string;
  /** Nota raíz MIDI estimada automáticamente por F0 (sin override) */
  detectedRootKey: number;
  /** Nota raíz MIDI efectiva aplicada en el mapeo (respeta singleRootKeyOverride si se definió) */
  effectiveRootKey: number;
  detectedF0Hz: number;
  sliceCount: number;
}
