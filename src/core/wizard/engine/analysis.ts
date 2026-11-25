// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Musician Wizard: análisis acústico del Paso 3
// Combina AcousticIntelligence (cat 0..9) + TakeDsp y filtra colas de reverb.
// ─────────────────────────────────────────────────────────

import {
  classifyTake,
  extractTakeFeatures,
  peakAmplitude,
  rmsDbfs,
} from '@abdsynths/shared/dsp/take/takeDsp.ts';
import { classifyAcousticSample, extractAcousticDescriptors } from '../../dsp/AcousticIntelligence.ts';
import { SpectralAnalyzer } from '../../dsp/SpectralAnalyzer.ts';
import {
  DEFAULT_SLICER_OPTIONS,
  sliceAudioBuffer,
  type DetectedSlice,
} from '../../dsp/AudioSlicerEngine.ts';
import { linearToDbfs } from './levels.ts';
import type { WizardAutoDecisionMetrics } from './types.ts';

const sharedSpectralAnalyzer = new SpectralAnalyzer();

export interface WizardTakeAnalysis {
  descriptors: ReturnType<typeof extractAcousticDescriptors>;
  acousticClass: ReturnType<typeof classifyAcousticSample>;
  takeClass: ReturnType<typeof classifyTake>;
  meaningfulEvents: DetectedSlice[];
  distinctPitchCount: number;
  autoDecisionMetrics: WizardAutoDecisionMetrics;
}

/**
 * Filtra falsos cortes provocados por colas de reverberación o ruido de sala:
 * descarta rebanadas secundarias cuya energía cae > 10 dB respecto al pico principal
 * y mantienen el mismo tono (±1 semitono), evitando trocear un pad o nota con reverb.
 */
function filterRealMusicalEvents(slices: DetectedSlice[]): {
  meaningfulEvents: DetectedSlice[];
  distinctPitchCount: number;
} {
  if (slices.length <= 1) {
    return { meaningfulEvents: slices, distinctPitchCount: slices.length };
  }
  const maxPeakDb = Math.max(...slices.map((s) => s.peakDb));
  const maxRmsDb = Math.max(...slices.map((s) => s.rmsDb));
  const meaningfulEvents: DetectedSlice[] = [];
  const pitchBuckets = new Set<number>();

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    const prev = meaningfulEvents[meaningfulEvents.length - 1];
    // Un corte secundario que cae > 7 dB en RMS o > 8 dB en pico respecto al cuerpo principal,
    // o que mantiene el mismo tono (±1 semitono), es cola de reverb/sala y no una nota nueva.
    const isQuietTailOfPrevious =
      prev !== undefined &&
      (sl.rmsDb < maxRmsDb - 7 ||
        sl.peakDb < maxPeakDb - 8 ||
        Math.abs((sl.rootKey ?? 60) - (prev.rootKey ?? 60)) <= 1);

    if (!isQuietTailOfPrevious) {
      meaningfulEvents.push(sl);
      // Agrupar por semitono para distinguir melodías reales de repeticiones/colas en la misma nota
      pitchBuckets.add(Math.round((sl.rootKey ?? 60) / 2));
    }
  }

  return {
    meaningfulEvents: meaningfulEvents.length > 0 ? meaningfulEvents : [slices[0]],
    distinctPitchCount: Math.max(1, pitchBuckets.size),
  };
}

export function analyzeWizardTake(
  pcm: Float32Array,
  sr: number,
  sensitivity: number,
  snapZeroCrossing: boolean,
  sourceName = ''
): WizardTakeAnalysis {
  const descriptors = extractAcousticDescriptors(pcm, sr, sharedSpectralAnalyzer);
  const acousticClass = classifyAcousticSample(descriptors, sourceName);
  const takeFeatures = extractTakeFeatures(pcm, sr);
  const takeClass = classifyTake(takeFeatures);

  // Probe transient slicing to see how many musical events exist
  const probeChromatic = sliceAudioBuffer(pcm, sr, {
    ...DEFAULT_SLICER_OPTIONS,
    mode: 'chromatic',
    sensitivity,
    snapZeroCrossing,
  });
  const activeProbeSlices = probeChromatic.slices.filter((s) => !s.isSilence);
  const { meaningfulEvents, distinctPitchCount } = filterRealMusicalEvents(activeProbeSlices);

  const rawPeakDb = linearToDbfs(peakAmplitude(pcm));
  const rawRmsDb = rmsDbfs(pcm);
  const crestDb =
    Number.isFinite(rawPeakDb) && Number.isFinite(rawRmsDb)
      ? Number((rawPeakDb - rawRmsDb).toFixed(1))
      : 0;

  const autoDecisionMetrics: WizardAutoDecisionMetrics = {
    transientDensityHz: Number(descriptors.transientDensityHz.toFixed(2)),
    sustainRatioPct: Math.round(descriptors.sustainRatio * 100),
    activeEventCount: meaningfulEvents.length,
    distinctPitchCount,
    crestFactorDb: crestDb,
    detectedF0Hz: Number(descriptors.detectedF0Hz.toFixed(1)),
    detectedMidiNote: descriptors.detectedMidiNote,
  };

  return {
    descriptors,
    acousticClass,
    takeClass,
    meaningfulEvents,
    distinctPitchCount,
    autoDecisionMetrics,
  };
}
