import type {
  AxionikArticulation,
  AxionikDahdsr,
  AxionikFilterBlock,
  AxionikFxBlock,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import type { DahdsrEnvelope, SynthArticulationConfig } from '../types.ts';
import { clamp, roundTo } from './types.ts';

export function mapDahdsr(env: DahdsrEnvelope): AxionikDahdsr {
  return {
    delay: roundTo(env.delaySec, 4),
    attack: roundTo(env.attackSec, 4),
    hold: roundTo(env.holdSec, 4),
    decay: roundTo(env.decaySec, 4),
    sustain: roundTo(clamp(env.sustainLevel, 0, 1), 4),
    release: roundTo(env.releaseSec, 4),
  };
}

export function mapArticulation(
  articulation: SynthArticulationConfig | undefined,
  expandedFilters: AxionikFilterBlock[],
  expandedFx: AxionikFxBlock[]
): AxionikArticulation {
  const ampEnv: AxionikDahdsr = articulation
    ? mapDahdsr(articulation.ampEnv)
    : { delay: 0, attack: 0.005, hold: 0, decay: 0, sustain: 1, release: 0.05 };
  const filters: AxionikFilterBlock[] = [];
  if (articulation) {
    filters.push({
      id: 'classic-filter',
      type: 'legacy-neuron',
      cutoffHz: roundTo(articulation.filter.cutoffHz, 1),
      resonance: roundTo(clamp(articulation.filter.resonanceDb / 40, 0, 1), 3),
      keytrack: roundTo(clamp(articulation.filter.keytrackCents / 1200, 0, 1), 3),
      bypass: !articulation.filter.enabled,
    });
  }
  for (const f of expandedFilters) filters.push({ ...f });
  const out: AxionikArticulation = {
    ampEnv,
    filters,
    fxChain: expandedFx.map((fx) => ({ ...fx })),
  };
  if (articulation) {
    if (articulation.modEnvEnabled) {
      out.modEnv = mapDahdsr(articulation.modEnv);
      out.modEnvToPitchCents = Math.round(articulation.modEnvToPitchCents);
    }
    if (typeof articulation.polyphony === 'number') {
      out.polyphony = clamp(Math.round(articulation.polyphony), 1, 64);
    }
    if (articulation.voiceMode) out.voiceMode = articulation.voiceMode;
    if (typeof articulation.glideTimeSec === 'number') {
      out.glideTimeSec = roundTo(Math.max(0, articulation.glideTimeSec), 4);
    }
  }
  return out;
}
