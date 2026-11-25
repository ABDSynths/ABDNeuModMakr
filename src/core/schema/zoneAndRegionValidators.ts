import { clampInt } from '../dsp/DspMath.ts';
import { cloneExtendedRegion } from '../extendedAdapter.ts';
import type { ExtendedRegion, MidiNote, Zone } from '../types.ts';
import {
  asFiniteNumber,
  clampNum,
  fieldError,
  isRecord,
  isSafeSampleName,
  MAX_EXTENDED_REGION_COUNT,
  validateIdField,
} from './constantsAndGuards.ts';

export function validateZone(raw: unknown, index: number): Zone {
  if (!isRecord(raw)) {
    throw new Error(`Invalid session JSON: zones[${index}] must be an object`);
  }
  const idRaw = raw['id'];
  const id =
    typeof idRaw === 'string' && idRaw.length > 0
      ? validateIdField(`zones[${index}].id`, idRaw, () => `imported-zone-${index}-${Date.now().toString(36)}`)
      : `imported-zone-${index}-${Date.now().toString(36)}`;

  const lowNum = asFiniteNumber(raw['lowKey'] ?? 0);
  const rootNum = asFiniteNumber(raw['rootKey'] ?? 60);
  const highNum = asFiniteNumber(raw['highKey'] ?? 127);
  if (lowNum === null) throw fieldError(`zones[${index}].lowKey`, 'must be a finite number 0..127');
  if (rootNum === null) throw fieldError(`zones[${index}].rootKey`, 'must be a finite number 0..127');
  if (highNum === null) throw fieldError(`zones[${index}].highKey`, 'must be a finite number 0..127');
  const lowKey = clampInt(lowNum, 0, 127);
  const rootKey = clampInt(rootNum, 0, 127);
  const highKey = clampInt(highNum, 0, 127);
  if (lowKey > highKey) {
    throw new Error(`Invalid session JSON: zones[${index}] has lowKey ${lowKey} > highKey ${highKey}`);
  }

  const sampleLowRaw = raw['sampleLow'] ?? null;
  const sampleHighRaw = raw['sampleHigh'] ?? null;
  if (sampleLowRaw !== null && (typeof sampleLowRaw !== 'string' || !isSafeSampleName(sampleLowRaw))) {
    throw fieldError(`zones[${index}].sampleLow`, 'must be a safe sample name (<=256, sin .. ni ruta absoluta) o null');
  }
  if (sampleHighRaw !== null && (typeof sampleHighRaw !== 'string' || !isSafeSampleName(sampleHighRaw))) {
    throw fieldError(`zones[${index}].sampleHigh`, 'must be a safe sample name (<=256, sin .. ni ruta absoluta) o null');
  }

  const velNum = asFiniteNumber(raw['velSplit'] ?? 64);
  if (velNum === null) throw fieldError(`zones[${index}].velSplit`, 'must be a finite number 2..127');
  const detuneNum = asFiniteNumber(raw['detune'] ?? 0);
  const volumeNum = asFiniteNumber(raw['volume'] ?? 0);
  const panNum = asFiniteNumber(raw['pan'] ?? 0);
  if (detuneNum === null) throw fieldError(`zones[${index}].detune`, 'must be a finite number -99..99');
  if (volumeNum === null) throw fieldError(`zones[${index}].volume`, 'must be a finite number -32..12');
  if (panNum === null) throw fieldError(`zones[${index}].pan`, 'must be a finite number -50..50');

  return {
    id,
    lowKey: lowKey as MidiNote,
    rootKey: rootKey as MidiNote,
    highKey: highKey as MidiNote,
    sampleLow: sampleLowRaw,
    sampleHigh: sampleHighRaw,
    velSplit: clampInt(velNum, 2, 127),
    detune: clampNum(detuneNum, -99, 99),
    volume: clampNum(volumeNum, -32, 12),
    pan: clampNum(panNum, -50, 50),
  };
}

export function validateExtendedRegions(extRegionsRaw: unknown): ExtendedRegion[] | undefined {
  if (!Array.isArray(extRegionsRaw)) return undefined;
  if (extRegionsRaw.length > MAX_EXTENDED_REGION_COUNT) {
    throw new Error(
      `Invalid session JSON: too many extended regions (${extRegionsRaw.length}, max ${MAX_EXTENDED_REGION_COUNT})`
    );
  }
  return extRegionsRaw
    .filter((r): r is Record<string, unknown> => isRecord(r))
    .map((r, i) => {
      let sampleName = '';
      if (typeof r.sampleName === 'string' && r.sampleName.length > 0) {
        if (!isSafeSampleName(r.sampleName)) {
          throw fieldError(`extendedRegions[${i}].sampleName`, 'must be a safe sample name o vacio');
        }
        sampleName = r.sampleName;
      }
      const sStart = asFiniteNumber(r.sampleStartFrame);
      const sEnd = asFiniteNumber(r.sampleEndFrame);
      const vVol = asFiniteNumber(r.velToVolumeDepth);
      const vPitch = asFiniteNumber(r.velToPitchCents);
      const mGroup = asFiniteNumber(r.muteGroup);
      const ksNote = asFiniteNumber(r.keyswitchNote);
      return cloneExtendedRegion({
        id: typeof r.id === 'string' && r.id ? validateIdField(`extendedRegions[${i}].id`, r.id, () => `ext-reg-${i + 1}`) : `ext-reg-${i + 1}`,
        sampleName,
        lowKey: clampInt(asFiniteNumber(r.lowKey) ?? 0, 0, 127),
        highKey: clampInt(asFiniteNumber(r.highKey) ?? 127, 0, 127),
        rootKey: clampInt(asFiniteNumber(r.rootKey) ?? 60, 0, 127),
        lowVel: clampInt(asFiniteNumber(r.lowVel) ?? 1, 1, 127),
        highVel: clampInt(asFiniteNumber(r.highVel) ?? 127, 1, 127),
        detune: clampNum(asFiniteNumber(r.detune) ?? 0, -99, 99),
        volume: clampNum(asFiniteNumber(r.volume) ?? 0, -32, 12),
        pan: clampNum(asFiniteNumber(r.pan) ?? 0, -50, 50),
        pitchKeytrack: clampInt(asFiniteNumber(r.pitchKeytrack) ?? 100, 0, 100),
        trigger: r.trigger === 'release' || r.trigger === 'first' || r.trigger === 'legato' ? r.trigger : 'attack',
        seqPosition: asFiniteNumber(r.seqPosition) ?? undefined,
        seqLength: asFiniteNumber(r.seqLength) ?? undefined,
        keyFadeIn: clampInt(asFiniteNumber(r.keyFadeIn) ?? 0, 0, 127),
        keyFadeOut: clampInt(asFiniteNumber(r.keyFadeOut) ?? 0, 0, 127),
        velFadeIn: clampInt(asFiniteNumber(r.velFadeIn) ?? 0, 0, 127),
        velFadeOut: clampInt(asFiniteNumber(r.velFadeOut) ?? 0, 0, 127),
        fadeCurve: r.fadeCurve === 'linear' || r.fadeCurve === 'spectral-morph' ? r.fadeCurve : 'equal-power',
        loopMode:
          r.loopMode === 'loop_continuous' || r.loopMode === 'loop_sustain' || r.loopMode === 'ping_pong' || r.loopMode === 'loop_backward' || r.loopMode === 'one_shot'
            ? r.loopMode
            : 'no_loop',
        loopStart: Math.max(0, Math.round(asFiniteNumber(r.loopStart) ?? 0)),
        loopEnd: Math.max(0, Math.round(asFiniteNumber(r.loopEnd) ?? 0)),
        loopCrossfadeMs: Math.max(0, Math.round(asFiniteNumber(r.loopCrossfadeMs) ?? 0)),
        sampleRate: asFiniteNumber(r.sampleRate) ?? undefined,
        numChannels: asFiniteNumber(r.numChannels) ?? undefined,
        sampleStartFrame: sStart !== null ? Math.max(0, Math.round(sStart)) : undefined,
        sampleEndFrame: sEnd !== null ? Math.max(0, Math.round(sEnd)) : undefined,
        reversed: typeof r.reversed === 'boolean' ? r.reversed : undefined,
        playLogic: r.playLogic === 'always' || r.playLogic === 'round_robin' || r.playLogic === 'random' || r.playLogic === 'velocity' ? r.playLogic : undefined,
        velToVolumeDepth: vVol !== null ? clampNum(vVol, -100, 100) : undefined,
        velToPitchCents: vPitch !== null ? clampNum(vPitch, -1200, 1200) : undefined,
        groupId: typeof r.groupId === 'string' && r.groupId.trim() ? r.groupId.trim().slice(0, 64) : undefined,
        groupName: typeof r.groupName === 'string' && r.groupName.trim() ? r.groupName.trim().slice(0, 64) : undefined,
        muteGroup: mGroup !== null ? clampInt(mGroup, 0, 32) : undefined,
        keyswitchNote: ksNote !== null ? clampInt(ksNote, 0, 127) : undefined,
      });
    });
}
