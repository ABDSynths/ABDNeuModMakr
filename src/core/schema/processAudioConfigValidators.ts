import { clampInt } from '../dsp/DspMath.ts';
import { DEFAULT_MASTER_WAVE_CONFIG } from '../dsp/MasterWaveEnhancer.ts';
import type {
  AiAssistanceConfig,
  ClassifierMethod,
  CommonPlaybackDefaults,
  CoverArtworkMethod,
  CrossfadeCurve,
  DeEsserMethod,
  DenoiseMethod,
  LoopExpansionMethod,
  LoopMode,
  MasterChannelLayout,
  MasterPromotionMethod,
  MasterWaveConfig,
  MasterWaveMethod,
  PitchAndSlicerMethod,
  SeparationMethod,
  TriggerMode,
  UnifiedSurfaceUiConfig,
} from '../types.ts';
import {
  asFiniteNumber,
  clampNum,
  isRecord,
  validateAiBridgeEndpoint,
} from './constantsAndGuards.ts';

export function validateMasterWaveConfig(raw: unknown): MasterWaveConfig | undefined {
  if (!isRecord(raw)) return undefined;
  const pm = raw['promotionMethod'];
  const cl = raw['channelLayout'];
  return {
    promotionMethod:
      pm === 'direct-conversion' || pm === 'dsp-enhanced' || pm === 'ai-bridge'
        ? (pm as MasterPromotionMethod)
        : DEFAULT_MASTER_WAVE_CONFIG.promotionMethod,
    channelLayout:
      cl === 'original' || cl === 'stereo' || cl === 'quad-surround'
        ? (cl as MasterChannelLayout)
        : DEFAULT_MASTER_WAVE_CONFIG.channelLayout,
    targetSampleRate: clampInt(asFiniteNumber(raw['targetSampleRate']) ?? 96000, 44100, 192000),
    targetBitDepth: 24,
    minLoopDurationSec: clampNum(asFiniteNumber(raw['minLoopDurationSec']) ?? 4.0, 0, 30),
    enableBandwidthExtension:
      typeof raw['enableBandwidthExtension'] === 'boolean'
        ? raw['enableBandwidthExtension']
        : DEFAULT_MASTER_WAVE_CONFIG.enableBandwidthExtension,
    enableDenoiseGate:
      typeof raw['enableDenoiseGate'] === 'boolean'
        ? raw['enableDenoiseGate']
        : DEFAULT_MASTER_WAVE_CONFIG.enableDenoiseGate,
    aiBridgeEndpoint: validateAiBridgeEndpoint(raw['aiBridgeEndpoint']),
  };
}

export function validateCommonPlayback(raw: unknown): CommonPlaybackDefaults | undefined {
  if (!isRecord(raw)) return undefined;
  const rawMode = raw['loopMode'];
  const loopMode: LoopMode =
    rawMode === 'loop_continuous' || rawMode === 'loop_sustain' || rawMode === 'ping_pong' || rawMode === 'loop_backward' || rawMode === 'one_shot'
      ? rawMode
      : 'no_loop';
  const trigRaw = raw['trigger'];
  const trigger: TriggerMode =
    trigRaw === 'release' || trigRaw === 'first' || trigRaw === 'legato' ? trigRaw : 'attack';
  const fcRaw = raw['fadeCurve'];
  const fadeCurve: CrossfadeCurve =
    fcRaw === 'linear' || fcRaw === 'spectral-morph' ? fcRaw : 'equal-power';
  return {
    loopMode,
    pitchKeytrack: clampInt(asFiniteNumber(raw['pitchKeytrack']) ?? 100, 0, 100),
    trigger,
    fadeCurve,
  };
}

export function validateAiConfig(raw: unknown): AiAssistanceConfig | undefined {
  if (!isRecord(raw)) return undefined;
  const validMw = (v: unknown): MasterWaveMethod => (v === 'ai' || v === 'bypass' ? v : 'dsp');
  const validSep = (v: unknown): SeparationMethod => (v === 'ai' || v === 'bypass' ? v : 'dsp');
  const validLoop = (v: unknown): LoopExpansionMethod => (v === 'ai' || v === 'manual' ? v : 'dsp');
  const validClf = (v: unknown): ClassifierMethod => (v === 'ai' || v === 'manual' ? v : 'dsp');
  const validDen = (v: unknown): DenoiseMethod => (v === 'ai' || v === 'bypass' ? v : 'dsp');
  const validPitch = (v: unknown): PitchAndSlicerMethod => (v === 'ai' || v === 'bypass' ? v : 'dsp');
  const validDeEsser = (v: unknown): DeEsserMethod => (v === 'ai' || v === 'bypass' ? v : 'dsp');
  const validCover = (v: unknown): CoverArtworkMethod =>
    v === 'local-ai' || v === 'cloud-ai' || v === 'bypass' ? (v as CoverArtworkMethod) : 'procedural';
  return {
    enabled: typeof raw['enabled'] === 'boolean' ? raw['enabled'] : false,
    masterWave: validMw(raw['masterWave']),
    separation: validSep(raw['separation']),
    loopExpansion: validLoop(raw['loopExpansion']),
    classifier: validClf(raw['classifier']),
    denoise: validDen(raw['denoise']),
    pitchAndSlicer: validPitch(raw['pitchAndSlicer']),
    deEsser: validDeEsser(raw['deEsser']),
    coverArtwork: validCover(raw['coverArtwork']),
  };
}

export function validateUnifiedSurfaceConfig(raw: unknown): UnifiedSurfaceUiConfig | undefined {
  if (!isRecord(raw)) return undefined;
  const topologyMode =
    raw['topologyMode'] === 'melodic_surface' || raw['topologyMode'] === 'drum_kit_surface'
      ? raw['topologyMode']
      : 'auto';
  const resolutionStrategy = raw['resolutionStrategy'] === 'manual' ? ('manual' as const) : ('auto' as const);
  let tempoSync: UnifiedSurfaceUiConfig['tempoSync'];
  if (isRecord(raw['tempoSync'])) {
    const t = raw['tempoSync'];
    const grooveRaw = t['grooveMode'];
    const grooveMode =
      grooveRaw === 'rex_loop' || grooveRaw === 'melodic_phrase' || grooveRaw === 'sliced_kit' || grooveRaw === 'slice_synced'
        ? grooveRaw
        : 'free';
    const tsRaw = t['timeSignature'];
    const timeSignature: [number, number] =
      Array.isArray(tsRaw) && tsRaw.length === 2
        ? [clampInt(asFiniteNumber(tsRaw[0]) ?? 4, 1, 32), clampInt(asFiniteNumber(tsRaw[1]) ?? 4, 1, 32)]
        : [4, 4];
    tempoSync = {
      enabled: typeof t['enabled'] === 'boolean' ? t['enabled'] : false,
      sourceBpm: clampNum(asFiniteNumber(t['sourceBpm']) ?? 120, 20, 300),
      targetBpm: clampNum(asFiniteNumber(t['targetBpm']) ?? 120, 20, 300),
      barCount: clampInt(asFiniteNumber(t['barCount']) ?? 2, 1, 64),
      timeSignature,
      grooveMode,
      ...(asFiniteNumber(t['sliceCount']) !== null ? { sliceCount: clampInt(asFiniteNumber(t['sliceCount']) ?? 0, 0, 512) } : {}),
    };
  }
  return {
    topologyMode,
    resolutionStrategy,
    ...(typeof raw['includeOutliers'] === 'boolean' ? { includeOutliers: raw['includeOutliers'] } : {}),
    ...(typeof raw['preserveHybridTransients'] === 'boolean' ? { preserveHybridTransients: raw['preserveHybridTransients'] } : {}),
    ...(asFiniteNumber(raw['formantLock01']) !== null ? { formantLock01: clampNum(asFiniteNumber(raw['formantLock01']) ?? 1, 0, 1) } : {}),
    ...(asFiniteNumber(raw['attackShorten01']) !== null ? { attackShorten01: clampNum(asFiniteNumber(raw['attackShorten01']) ?? 0, 0, 1) } : {}),
    ...(asFiniteNumber(raw['releaseExtendSec']) !== null ? { releaseExtendSec: clampNum(asFiniteNumber(raw['releaseExtendSec']) ?? 0, 0, 10) } : {}),
    ...(asFiniteNumber(raw['inharmonicityB']) !== null ? { inharmonicityB: clampNum(asFiniteNumber(raw['inharmonicityB']) ?? 0, 0, 0.05) } : {}),
    ...(asFiniteNumber(raw['parity']) !== null ? { parity: clampNum(asFiniteNumber(raw['parity']) ?? 0, -1, 1) } : {}),
    ...(asFiniteNumber(raw['residualMix']) !== null ? { residualMix: clampNum(asFiniteNumber(raw['residualMix']) ?? 0.15, 0, 1) } : {}),
    ...(tempoSync ? { tempoSync } : {}),
  };
}
