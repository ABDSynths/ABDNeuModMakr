// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Coherence Rules, Schedule & Retry Indices
// ─────────────────────────────────────────────────────────

import type {
  MidiAutoSampleManifest,
  MidiCapturedNoteEvent,
} from '@abdsynths/shared/contracts/recordingSession';
import { generateSweepSchedule } from '@abdsynths/shared/dsp/take';
import { FACTORY_DRUM_MAP_PRESETS } from '../drumMapParser.ts';
import {
  getMaxOctavesForStartOctave,
  type AutoSamplerConfig,
  type CoherenceChangeField,
  type CoherenceMutationInput,
} from './configTypes.ts';
import { resizeManualVelocityList } from './manualVelocities.ts';

export function enforceAutoSamplerConfigCoherence(
  config: AutoSamplerConfig,
  mutation?: CoherenceChangeField | CoherenceMutationInput
): { config: AutoSamplerConfig; notice?: string; adjustmentNote?: string } {
  const mutObj: CoherenceMutationInput =
    typeof mutation === 'string' ? { changedField: mutation } : (mutation ?? {});
  const changedField = mutObj.changedField;

  const next: AutoSamplerConfig = {
    ...config,
    manualVelocities: [...(mutObj.newManualVelocities ?? config.manualVelocities)],
    ...(mutObj.newStartOctave !== undefined ? { startOctave: mutObj.newStartOctave } : {}),
    ...(mutObj.newOctaveCount !== undefined ? { octaveCount: mutObj.newOctaveCount } : {}),
    ...(mutObj.newVelocityLayers !== undefined ? { velocityLayers: mutObj.newVelocityLayers } : {}),
    ...(mutObj.newVelocityCurve !== undefined ? { velocityCurve: mutObj.newVelocityCurve } : {}),
  };
  let notice: string | undefined;

  next.startOctave = Math.max(0, Math.min(6, Math.round(next.startOctave)));
  const maxOct = getMaxOctavesForStartOctave(next.startOctave);
  if (next.octaveCount > maxOct) {
    next.octaveCount = maxOct;
    notice = `Desde C${next.startOctave} caben como máximo ${maxOct} octavas dentro del rango MIDI (0..127).`;
  } else {
    next.octaveCount = Math.max(1, Math.min(maxOct, Math.round(next.octaveCount)));
  }

  next.velocityLayers = Math.max(1, Math.min(8, Math.round(next.velocityLayers)));

  if (changedField === 'velocityCurve') {
    if (next.velocityCurve === 'classic_neuron_2layer' && next.velocityLayers !== 2) {
      next.velocityLayers = 2;
      notice = 'Clásica Neuron fijada automáticamente a 2 capas de velocidad (v60 / v120).';
    } else if (
      (next.velocityCurve === 'linear' ||
        next.velocityCurve === 'high_precision' ||
        next.velocityCurve === 'low_precision') &&
      next.velocityLayers < 2
    ) {
      next.velocityLayers = 3;
      notice = 'Las curvas de distribución requieren al menos 2 capas; ajustado a 3 capas.';
    } else if (next.velocityCurve === 'manual_table') {
      if (next.manualVelocities.length === 0) {
        next.manualVelocities = [60, 120];
      }
      next.velocityLayers = next.manualVelocities.length;
    }
  } else if (changedField === 'velocityLayers') {
    if (next.velocityCurve === 'classic_neuron_2layer' && next.velocityLayers !== 2) {
      next.velocityCurve = 'linear';
      notice =
        next.velocityLayers === 1
          ? 'Con 1 sola capa se desactiva Clásica Neuron (2 capas) y se usa velocidad única (v127).'
          : `Clásica Neuron es exclusiva de 2 capas; al elegir ${next.velocityLayers} capas se cambia a curva Lineal.`;
    } else if (next.velocityCurve === 'manual_table') {
      next.manualVelocities = resizeManualVelocityList(next.manualVelocities, next.velocityLayers);
    }
  } else if (changedField === 'manualVelocities') {
    next.velocityCurve = 'manual_table';
    next.velocityLayers = Math.max(1, Math.min(8, next.manualVelocities.length));
  } else {
    if (next.velocityCurve === 'classic_neuron_2layer') {
      next.velocityLayers = 2;
    } else if (next.velocityCurve === 'manual_table') {
      if (next.manualVelocities.length === 0) {
        next.manualVelocities = [100];
      }
      next.velocityLayers = next.manualVelocities.length;
    }
  }

  return {
    config: next,
    ...(notice ? { notice, adjustmentNote: notice } : {}),
  };
}

export function buildScheduleFromConfig(config: AutoSamplerConfig): MidiCapturedNoteEvent[] {
  if (config.mode === 'live_midi_capture') {
    return [];
  }
  const activeDrumMap =
    config.mode === 'drum_map'
      ? config.drumMap && config.drumMap.hits.length > 0
        ? config.drumMap
        : FACTORY_DRUM_MAP_PRESETS.tr808_909
      : null;

  return generateSweepSchedule({
    startOctave: config.startOctave,
    octaveCount: config.octaveCount,
    notesPerOctave: config.notesPerOctave,
    velocityConfig: {
      layerCount: config.velocityLayers,
      curve: config.velocityCurve,
      manualVelocities: config.manualVelocities,
    },
    roundRobinCount: config.roundRobinCount,
    extendToFullKeybed: config.extendToFullKeybed,
    ...(activeDrumMap
      ? {
          explicitHits: activeDrumMap.hits.map((h) => ({
            midiNote: h.midiNote,
            name: h.name,
            muteGroup: h.muteGroup,
            velocities: h.velocities ?? activeDrumMap.defaultVelocities,
          })),
        }
      : {}),
  });
}

export function getPendingOrFailedEventIndices(
  manifest: MidiAutoSampleManifest,
  specificCellIndex?: number
): number[] {
  if (
    specificCellIndex !== undefined &&
    specificCellIndex >= 0 &&
    specificCellIndex < manifest.events.length
  ) {
    return [specificCellIndex];
  }
  const indices: number[] = [];
  for (let i = 0; i < manifest.events.length; i++) {
    const st = manifest.events[i].status;
    if (st === 'pending' || st === 'failed' || st === 'recording') {
      indices.push(i);
    }
  }
  return indices;
}
