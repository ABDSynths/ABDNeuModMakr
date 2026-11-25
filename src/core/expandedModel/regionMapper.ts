import type {
  AxionikDahdsr,
  AxionikHybridTransient,
  AxionikRegion,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { basename } from '../pathUtils.ts';
import type { ExtendedRegion } from '../types.ts';
import { clamp, roundTo } from './types.ts';

export function mapRegion(
  region: ExtendedRegion,
  hybridTransient?: AxionikHybridTransient
): AxionikRegion {
  const out: AxionikRegion = {
    id: region.id,
    sampleRef: basename(region.sampleName) || region.sampleName,
    lowKey: region.lowKey,
    highKey: region.highKey,
    rootKey: region.rootKey,
    lowVel: region.lowVel,
    highVel: region.highVel,
    detuneCents: roundTo(region.detune, 2),
    volumeDb: roundTo(region.volume, 2),
    pan: roundTo(clamp(region.pan / 50, -1, 1), 3),
    pitchKeytrack: region.pitchKeytrack,
    sampleRate: Math.max(8000, Math.round(region.sampleRate ?? 44100)),
    loop: {
      mode: region.loopMode,
      startFrame: region.loopStart,
      endFrame: region.loopEnd,
      crossfadeMs: roundTo(region.loopCrossfadeMs, 2),
    },
  };
  if (region.trigger && region.trigger !== 'attack') {
    out.trigger = region.trigger;
  }
  if (typeof region.keyFadeIn === 'number' && region.keyFadeIn > 0) {
    out.keyFadeIn = region.keyFadeIn;
  }
  if (typeof region.keyFadeOut === 'number' && region.keyFadeOut > 0) {
    out.keyFadeOut = region.keyFadeOut;
  }
  if (typeof region.velFadeIn === 'number' && region.velFadeIn > 0) {
    out.velFadeIn = region.velFadeIn;
  }
  if (typeof region.velFadeOut === 'number' && region.velFadeOut > 0) {
    out.velFadeOut = region.velFadeOut;
  }
  if (region.fadeCurve && region.fadeCurve !== 'linear') {
    out.fadeCurve = region.fadeCurve;
  }
  const rrRegion = region as ExtendedRegion & {
    roundRobinGroup?: string;
    roundRobinIndex?: number;
  };
  if (rrRegion.roundRobinGroup) {
    out.roundRobinGroup = rrRegion.roundRobinGroup;
  }
  if (typeof rrRegion.roundRobinIndex === 'number') {
    out.roundRobinIndex = rrRegion.roundRobinIndex;
  } else if (typeof region.seqPosition === 'number' && region.seqPosition > 0) {
    out.roundRobinIndex = region.seqPosition;
  }
  if (typeof region.muteGroup === 'number' && region.muteGroup > 0) {
    out.muteGroup = Math.min(32, Math.round(region.muteGroup));
  }
  if (region.numChannels === 1 || region.numChannels === 2 || region.numChannels === 4) {
    out.channels = region.numChannels;
  }
  if (hybridTransient) {
    out.hybridTransient = {
      durationMs: roundTo(Math.max(0, hybridTransient.durationMs), 2),
      crossfadeMs: roundTo(Math.max(0, hybridTransient.crossfadeMs), 2),
      ...(typeof hybridTransient.gainDb === 'number'
        ? { gainDb: roundTo(hybridTransient.gainDb, 2) }
        : {}),
      ...(typeof hybridTransient.onsetFrame === 'number'
        ? { onsetFrame: Math.max(0, Math.floor(hybridTransient.onsetFrame)) }
        : {}),
      ...(typeof hybridTransient.spliceFrameIndex === 'number'
        ? {
            spliceFrameIndex: Math.max(0, Math.floor(hybridTransient.spliceFrameIndex)),
          }
        : {}),
    };
  }
  if (region.hasArticulationOverride && region.ampEnvOverride) {
    const o = region.ampEnvOverride;
    const partial: Partial<AxionikDahdsr> = {};
    if (typeof o.delaySec === 'number') partial.delay = roundTo(o.delaySec, 4);
    if (typeof o.attackSec === 'number') partial.attack = roundTo(o.attackSec, 4);
    if (typeof o.holdSec === 'number') partial.hold = roundTo(o.holdSec, 4);
    if (typeof o.decaySec === 'number') partial.decay = roundTo(o.decaySec, 4);
    if (typeof o.sustainLevel === 'number') {
      partial.sustain = roundTo(clamp(o.sustainLevel, 0, 1), 4);
    }
    if (typeof o.releaseSec === 'number') partial.release = roundTo(o.releaseSec, 4);
    if (Object.keys(partial).length > 0) out.ampEnv = partial;
  }
  if (region.hasArticulationOverride && region.filterOverride?.cutoffHz !== undefined) {
    out.filter = {
      id: `${region.id}-filter`,
      type: 'legacy-neuron',
      cutoffHz: roundTo(region.filterOverride.cutoffHz, 1),
      resonance: roundTo(clamp((region.filterOverride.resonanceDb ?? 0) / 40, 0, 1), 3),
    };
  }
  return out;
}
