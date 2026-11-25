import type { Zone, ZoneAnalysisSummary } from '../../types.ts';
import type { parseModelFileSet } from '@abdsynths/shared/formats/neuron';
import type { ZoneBinaryPair } from '../../dsp/PipelineRunner.ts';
import { midiNoteToHz } from '../../dsp/WavDecoder.ts';
import { NEURON_SAMPLE_RATE } from '../../dsp/ScapeSphereGenerator.ts';
import type { ModelImportHost } from './types.ts';

export type ParsedNeuronBundle = ReturnType<typeof parseModelFileSet>;
export type ParsedSphere = NonNullable<ReturnType<ParsedNeuronBundle['spheres']['get']>>;
export type ParsedScape = ReturnType<ParsedNeuronBundle['scapes']['get']>;

export function buildHighVelEntry(
  host: ModelImportHost,
  bundle: ParsedNeuronBundle,
  zEntry: Zone,
  zoneIndex: number,
  hiIdx: number,
  highSampleName: string,
  inferredParamSet: number,
  inferredComplexity: number,
  binaryBySampleName: Map<string, ZoneBinaryPair>
): void {
  const hiScape = bundle.scapeBinaries?.get(hiIdx);
  const hiSphere = bundle.sphereBinaries?.get(hiIdx);
  if (!hiScape || !hiSphere || binaryBySampleName.has(highSampleName)) return;

  binaryBySampleName.set(highSampleName, { scapeBinary: hiScape, sphereBinary: hiSphere });
  host.getImportedBinaries().set(highSampleName, {
    scapeBinary: hiScape,
    sphereBinary: hiSphere,
    origParameterSet: inferredParamSet,
    complexity: inferredComplexity,
    summary: {
      zoneId: `zone_${zoneIndex + 1}`,
      lowKey: zEntry.lowKey,
      rootKey: zEntry.rootKey,
      highKey: zEntry.highKey,
      sampleName: highSampleName,
      sampleRate: 44100,
      durationSec: 1.0,
      detectedF0Hz: 440,
      targetF0Hz: 440,
      gridResidualCents: 0,
      gridObservations: 16,
      gridBand: 'green',
      gridNotice: 'Imported .sphere (High Vel preserved)',
      layerCount: 1,
      frameCount: 16,
      activePartials: 64,
      octaveFoldCents: 0,
      biGrid: false,
      amplitudes: new Array<number>(64).fill(0),
      frequencyOffsets: new Array<number>(64).fill(0),
    },
  });
}

export function buildSphereZoneSummary(
  zone: Zone,
  sampleName: string,
  parsedSphere: ParsedSphere,
  parsedScape: ParsedScape
): ZoneAnalysisSummary {
  const res = parsedSphere.header.resolution || parsedScape?.header.resolution || 100;
  const targetF0Hz = Number(midiNoteToHz(zone.rootKey).toFixed(2));
  const detectedF0Hz = Number((res > 0 ? NEURON_SAMPLE_RATE / res : targetF0Hz).toFixed(2));
  const midFrame = parsedSphere.frames[Math.floor(parsedSphere.frames.length / 2)] ?? parsedSphere.frames[0];
  const amps = new Array<number>(64).fill(0);
  const offs = new Array<number>(64).fill(0);
  if (midFrame) {
    for (const p of midFrame.partials) {
      if (p.frequency <= 0 || p.amplitude <= 0) continue;
      const freqHz = p.frequency * 0.5;
      const harmIdx = Math.round(freqHz / Math.max(20, detectedF0Hz)) - 1;
      if (harmIdx >= 0 && harmIdx < 64) {
        const normAmp = p.amplitude / 65535.0;
        if (normAmp > amps[harmIdx]) {
          amps[harmIdx] = normAmp;
          offs[harmIdx] = Number((freqHz - (harmIdx + 1) * detectedF0Hz).toFixed(2));
        }
      }
    }
  }
  return {
    zoneId: zone.id,
    lowKey: zone.lowKey,
    rootKey: zone.rootKey,
    highKey: zone.highKey,
    sampleName,
    sampleRate: 44100,
    durationSec: 1.0,
    detectedF0Hz,
    targetF0Hz,
    gridResidualCents: 0,
    gridObservations: parsedSphere.frames.length,
    gridBand: 'green',
    gridNotice: `Imported .sphere (${parsedSphere.frames.length} frames, ${parsedSphere.header.stickModes} modes)`,
    layerCount: 1,
    frameCount: parsedSphere.frames.length,
    activePartials: midFrame?.partialCount ?? 64,
    octaveFoldCents: 0,
    biGrid: false,
    amplitudes: amps,
    frequencyOffsets: offs,
  };
}
