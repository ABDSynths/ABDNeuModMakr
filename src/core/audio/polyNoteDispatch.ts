// ─────────────────────────────────────────────────────────
// Pure PolyNoteOn dispatch builders for Classic and Extended mode
// ─────────────────────────────────────────────────────────

import { computeRegionCrossfadeGain, type NoteTargets } from '../noteMapping.ts';
import type { PolyNoteOnOptions } from '../audioPreview.ts';
import type { ExtendedRegion, MidiNote, SynthArticulationConfig, Zone } from '../types.ts';
import { computeReleaseTriggerGainLinear } from '@abdsynths/shared/formats/sampler';

function resolveRegionArticulation(
  reg: ExtendedRegion | undefined,
  art: SynthArticulationConfig
): { ampEnv: PolyNoteOnOptions['ampEnv']; filter: PolyNoteOnOptions['filter'] } {
  const ampEnv =
    reg?.hasArticulationOverride && reg.ampEnvOverride
      ? { ...art.ampEnv, ...reg.ampEnvOverride }
      : art.ampEnvEnabled !== false
        ? art.ampEnv
        : undefined;
  const filter =
    reg?.hasArticulationOverride && reg.filterOverride
      ? { ...art.filter, ...reg.filterOverride, enabled: true }
      : art.filter.enabled
        ? art.filter
        : undefined;
  return { ampEnv, filter };
}

function regionToPolyNoteOptions(
  reg: ExtendedRegion,
  art: SynthArticulationConfig,
  note: MidiNote,
  velocity: number,
  extraGain = 1.0,
  isReleaseTrigger = false
): PolyNoteOnOptions {
  const { ampEnv, filter } = resolveRegionArticulation(reg, art);
  return {
    note,
    velocity,
    sampleName: reg.sampleName,
    rootKey: reg.rootKey,
    pitchKeytrack: reg.pitchKeytrack ?? 100,
    detuneCents: reg.detune,
    volumeDb: reg.volume,
    pan: reg.pan,
    gainMultiplier: computeRegionCrossfadeGain(reg, note, velocity) * extraGain,
    ...(isReleaseTrigger
      ? { isReleaseTrigger: true }
      : {
          loopMode: reg.loopMode,
          loopStartFrame: reg.loopStart,
          loopEndFrame: reg.loopEnd,
          loopCrossfadeMs: reg.loopCrossfadeMs,
          muteGroup: reg.muteGroup,
          offMode: reg.offMode,
          offTimeSec: reg.offTimeSec,
        }),
    sampleStartFrame: reg.sampleStartFrame,
    sampleEndFrame: reg.sampleEndFrame,
    reversed: reg.reversed,
    ampEnv,
    filter,
    maxPolyphony: art.polyphony,
  };
}

export function buildPolyNoteAttackOptions(params: {
  isExtended: boolean;
  targets: NoteTargets;
  zone?: Zone;
  articulation: SynthArticulationConfig;
  note: MidiNote;
  velocity: number;
}): PolyNoteOnOptions[] {
  const { isExtended, targets, zone, articulation, note, velocity } = params;
  if (isExtended) {
    const rawList =
      targets.regions && targets.regions.length > 0
        ? targets.regions
        : targets.region
          ? [targets.region]
          : [];
    const candidateRegs = rawList.filter((r) => Boolean(r.sampleName));
    if (candidateRegs.length > 0) {
      return candidateRegs.map((reg) =>
        regionToPolyNoteOptions(reg, articulation, note, velocity)
      );
    }
    const fallbackSample = targets.sampleName ?? zone?.sampleLow ?? '';
    if (!fallbackSample) return [];
    const { ampEnv, filter } = resolveRegionArticulation(undefined, articulation);
    return [{
      note,
      velocity,
      sampleName: fallbackSample,
      rootKey: targets.rootKey ?? zone?.rootKey ?? 60,
      pitchKeytrack: 100,
      detuneCents: zone?.detune ?? 0,
      volumeDb: zone?.volume ?? 0,
      pan: zone?.pan ?? 0,
      gainMultiplier: 1.0,
      ampEnv,
      filter,
      maxPolyphony: articulation.polyphony,
    }];
  }

  if (!zone) return [];
  const sampleName = targets.sampleName ?? zone.sampleLow ?? '';
  if (!sampleName) return [];
  const { ampEnv, filter } = resolveRegionArticulation(undefined, articulation);
  return [{
    note,
    velocity,
    sampleName,
    rootKey: targets.rootKey ?? zone.rootKey,
    pitchKeytrack: 100,
    detuneCents: zone.detune,
    volumeDb: zone.volume,
    pan: zone.pan,
    gainMultiplier: 1.0,
    ampEnv,
    filter,
    maxPolyphony: articulation.polyphony,
  }];
}

export function buildPolyNoteReleaseOptions(params: {
  releaseTargets: NoteTargets;
  articulation: SynthArticulationConfig;
  note: MidiNote;
  velocity?: number;
  holdDurationSec: number;
}): PolyNoteOnOptions[] {
  const { releaseTargets, articulation, note, velocity = 80, holdDurationSec } = params;
  const rawList =
    releaseTargets.regions && releaseTargets.regions.length > 0
      ? releaseTargets.regions
      : releaseTargets.region
        ? [releaseTargets.region]
        : [];
  const candidateRegs = rawList.filter((r) => Boolean(r.sampleName));
  if (candidateRegs.length > 0) {
    return candidateRegs.map((reg) =>
      regionToPolyNoteOptions(
        reg,
        articulation,
        note,
        velocity,
        computeReleaseTriggerGainLinear(reg.rtDecayDbPerSec, holdDurationSec),
        true
      )
    );
  }
  if (!releaseTargets.sampleName) return [];
  const { ampEnv, filter } = resolveRegionArticulation(undefined, articulation);
  return [{
    note,
    velocity,
    sampleName: releaseTargets.sampleName,
    rootKey: releaseTargets.rootKey ?? 60,
    pitchKeytrack: 100,
    gainMultiplier: 1.0,
    ampEnv,
    filter,
    maxPolyphony: articulation.polyphony,
    isReleaseTrigger: true,
  }];
}
