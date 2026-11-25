// ─────────────────────────────────────────────────────────
// Neuron bank — regiones del preset (extended model o map.script)
// ─────────────────────────────────────────────────────────

import type { ParsedImportRegion } from '../rawSamplerParsers.ts';
import type { NeuronCapsule, NeuronParsedModel } from './types.ts';

/**
 * Prefiere las regiones del modelo extendido de la cápsula; si no las hay,
 * traduce las zonas activas de `map.script` (una región por capa de velocidad).
 */
export function buildNeuronRegions(
  capsule: NeuronCapsule,
  parsedModel: NeuronParsedModel,
  resolveSample: (sourceRef: string | null | undefined, rootKey: number) => string
): ParsedImportRegion[] {
  const regions: ParsedImportRegion[] = [];
  let extendedRegionsLoaded = false;

  if (capsule.isTimeCapsule && capsule.manifest?.extendedRegions?.length) {
    for (let i = 0; i < capsule.manifest.extendedRegions.length; i++) {
      const er = capsule.manifest.extendedRegions[i];
      const resolvedSample = resolveSample(er.sampleName, er.rootKey);
      regions.push({
        id: er.id || `neuron_reg_${i + 1}`,
        sampleName: resolvedSample,
        samplePath: resolvedSample,
        rootKey: er.rootKey,
        lowKey: er.lowKey,
        highKey: er.highKey,
        lowVel: er.lowVel,
        highVel: er.highVel,
        detuneCents: er.detune,
        volumeDb: er.volume,
        pan: er.pan,
        loopMode: er.loopMode ?? 'no_loop',
        loopStart: er.loopStart ?? 0,
        loopEnd: er.loopEnd ?? 0,
      });
    }
    extendedRegionsLoaded = regions.length > 0;
  }

  if (!extendedRegionsLoaded) {
    const activeZones = parsedModel.mapScript.activeZones;
    for (let i = 0; i < activeZones.length; i++) {
      const z = activeZones[i];
      const hasHighLayer = Boolean(z.sampleHigh && z.sampleHigh !== z.sampleLow);
      const split = z.velSplit && z.velSplit > 1 && z.velSplit <= 127 ? z.velSplit : 64;

      const lowSampleWav = resolveSample(z.sampleLow, z.rootKey);
      regions.push({
        id: `${z.id}_low`,
        sampleName: lowSampleWav,
        samplePath: lowSampleWav,
        rootKey: z.rootKey,
        lowKey: z.lowKey,
        highKey: z.highKey,
        lowVel: 1,
        highVel: hasHighLayer ? split - 1 : 127,
        detuneCents: z.detune,
        volumeDb: z.volume,
        pan: z.pan,
        loopMode: 'no_loop',
        loopStart: 0,
        loopEnd: 0,
      });

      if (hasHighLayer && z.sampleHigh) {
        const highSampleWav = resolveSample(z.sampleHigh, z.rootKey);
        regions.push({
          id: `${z.id}_high`,
          sampleName: highSampleWav,
          samplePath: highSampleWav,
          rootKey: z.rootKey,
          lowKey: z.lowKey,
          highKey: z.highKey,
          lowVel: split,
          highVel: 127,
          detuneCents: z.detune,
          volumeDb: z.volume,
          pan: z.pan,
          loopMode: 'no_loop',
          loopStart: 0,
          loopEnd: 0,
        });
      }
    }
  }

  return regions;
}
