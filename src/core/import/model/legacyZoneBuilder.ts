import type { Zone, ZoneAnalysisSummary } from '../../types.ts';
import { createZone } from '../../sessionFactory.ts';
import { resynthesizeNeuronModelSource } from '@abdsynths/shared/formats/neuron';
import { analyzeSingleZone, type ZoneBinaryPair } from '../../dsp/PipelineRunner.ts';
import { encodePcm16Wav, synthesizeDemoWav } from '../../dsp/WavDecoder.ts';
import type { ModelImportHost } from './types.ts';
import {
  buildHighVelEntry,
  buildSphereZoneSummary,
  type ParsedNeuronBundle,
} from './sphereSummary.ts';

export type { ParsedNeuronBundle };

export interface BuiltZoneArtifacts {
  newZones: Zone[];
  zonesAnalysis: ZoneAnalysisSummary[];
  zoneBinaries: ZoneBinaryPair[];
}

export function buildImportedZoneArtifacts(
  host: ModelImportHost,
  bundle: ParsedNeuronBundle,
  activeZones: Zone[],
  inferredParamSet: number,
  inferredComplexity: number
): BuiltZoneArtifacts {
  const newZones: Zone[] = [];
  const zonesAnalysis: ZoneAnalysisSummary[] = [];
  const sourceSampleNames = new Map<number, string>();
  const binaryBySampleName = new Map<string, ZoneBinaryPair>();
  const importedBinaries = host.getImportedBinaries();
  const analyzer = host.getAnalyzer();

  const buildResynthSourceWav = (
    srcIdx: number,
    zEntry: Zone,
    suffix = ''
  ): { sampleName: string; wavBuf: ArrayBuffer } => {
    const explicitCandidate = suffix === '' ? zEntry.sampleLow : zEntry.sampleHigh;
    if (
      explicitCandidate &&
      bundle.embeddedSamples?.has(explicitCandidate) &&
      host.hasSampleBuffer(explicitCandidate) &&
      !bundle.spheres.has(srcIdx) &&
      !bundle.scapes.has(srcIdx)
    ) {
      return { sampleName: explicitCandidate, wavBuf: host.getSampleBuffer(explicitCandidate)! };
    }
    const existingName = sourceSampleNames.get(srcIdx);
    if (existingName && host.hasSampleBuffer(existingName)) {
      return { sampleName: existingName, wavBuf: host.getSampleBuffer(existingName)! };
    }
    const sampleName = `${bundle.name}_S${String(srcIdx).padStart(2, '0')}_K${String(zEntry.rootKey).padStart(3, '0')}${suffix}.wav`;
    const parsedSphere = bundle.spheres.get(srcIdx);
    const parsedScape = bundle.scapes.get(srcIdx);
    const pcmFloat = (parsedSphere && parsedSphere.frames.length > 0) || parsedScape
      ? resynthesizeNeuronModelSource(parsedSphere, parsedScape, 44100, 0.22)
      : null;

    const wavBuf = pcmFloat
      ? encodePcm16Wav(pcmFloat, 44100, {
          rootKey: zEntry.rootKey,
          lowKey: zEntry.lowKey,
          highKey: zEntry.highKey,
          detune: zEntry.detune,
        })
      : synthesizeDemoWav('strings', zEntry.rootKey, 44100, 1.0);

    host.setSampleBuffer(sampleName, wavBuf);
    sourceSampleNames.set(srcIdx, sampleName);
    return { sampleName, wavBuf };
  };

  for (let i = 0; i < activeZones.length; i++) {
    const zEntry = activeZones[i];
    const srcIdx = parseInt((zEntry.sampleLow ?? `${i + 1}`).replace(/\D+/g, ''), 10) || i + 1;
    const { sampleName, wavBuf } = buildResynthSourceWav(srcIdx, zEntry);

    let highSampleName: string | null = null;
    if (zEntry.sampleHigh) {
      const hiIdx = parseInt(zEntry.sampleHigh.replace(/\D+/g, ''), 10);
      if (!Number.isNaN(hiIdx) && hiIdx > 0 && hiIdx !== srcIdx) {
        highSampleName = buildResynthSourceWav(hiIdx, zEntry, '_v2').sampleName;
        buildHighVelEntry(
          host, bundle, zEntry, i, hiIdx, highSampleName,
          inferredParamSet, inferredComplexity, binaryBySampleName
        );
      }
    }

    const rawSphere = bundle.sphereBinaries?.get(srcIdx);
    const rawScape = bundle.scapeBinaries?.get(srcIdx);
    const parsedSphere = bundle.spheres.get(srcIdx);
    const parsedScape = bundle.scapes.get(srcIdx);

    const zone = createZone(zEntry.lowKey, zEntry.rootKey, zEntry.highKey, sampleName);
    zone.sampleHigh = highSampleName;
    zone.detune = zEntry.detune;
    zone.volume = zEntry.volume;
    zone.pan = zEntry.pan;
    newZones.push(zone);

    if (rawScape && rawSphere && parsedSphere) {
      const summaryItem = buildSphereZoneSummary(zone, sampleName, parsedSphere, parsedScape);
      zonesAnalysis.push(summaryItem);
      binaryBySampleName.set(sampleName, { scapeBinary: rawScape, sphereBinary: rawSphere });
      importedBinaries.set(sampleName, {
        scapeBinary: rawScape,
        sphereBinary: rawSphere,
        origParameterSet: parsedSphere.header.parameterSet ?? inferredParamSet,
        complexity: inferredComplexity,
        summary: summaryItem,
      });
    } else {
      const analyzed = analyzeSingleZone(
        { zone, wavBuffer: wavBuf },
        { modelName: bundle.name, modelNumber: bundle.slot, parameterSet: inferredParamSet, complexity: inferredComplexity, targetFormat: 'legacy-neuron' },
        analyzer
      );
      zonesAnalysis.push(analyzed.summary);
      binaryBySampleName.set(sampleName, {
        scapeBinary: rawScape ?? analyzed.scapeBinary,
        sphereBinary: rawSphere ?? analyzed.sphereBinary,
      });
    }
  }

  const zoneBinaries: ZoneBinaryPair[] = [];
  const seenSamples = new Set<string>();
  for (const z of newZones) {
    for (const sName of [z.sampleLow, z.sampleHigh]) {
      if (sName && !seenSamples.has(sName)) {
        seenSamples.add(sName);
        const pair = binaryBySampleName.get(sName);
        if (pair) zoneBinaries.push(pair);
      }
    }
  }
  return { newZones, zonesAnalysis, zoneBinaries };
}
