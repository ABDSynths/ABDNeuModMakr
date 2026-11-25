// ── Phase 11 suite / part05 — 11.11 multimuestra, Loris/DDSP/24-Bark y hybridTransient ──

import { isAxionikExpandedModel } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { buildAxionikExpandedModel } from '../../../src/core/expandedModelWriter.ts';
import { assert, makeBaseInput, makeRegion, makeSpectral } from './kit.ts';

export async function runPart05(): Promise<void> {
  // 11.11 Multimuestra real (`spectralBySample`), extensiones Loris/DDSP/24-Bark y `hybridTransient`.
  {
    const specC3 = makeSpectral(128, 6);
    const specC5 = makeSpectral(256, 8);
    const doc = buildAxionikExpandedModel(
      makeBaseInput({
        spectral: specC3,
        spectralBySample: {
          'piano_C3.wav': specC3,
          'samples/piano_C5.wav': specC5,
        },
        regions: [
          makeRegion({
            id: 'r-c3',
            sampleName: 'piano_C3.wav',
            lowKey: 36,
            highKey: 59,
            rootKey: 48,
            trigger: 'attack',
            keyFadeOut: 4,
            fadeCurve: 'spectral-morph',
            roundRobinGroup: 'rr-piano',
            roundRobinIndex: 1,
          }),
          makeRegion({
            id: 'r-c5',
            sampleName: 'samples/piano_C5.wav',
            lowKey: 60,
            highKey: 96,
            rootKey: 72,
            trigger: 'release',
            keyFadeIn: 4,
            fadeCurve: 'equal-power',
          }),
        ],
        hasHybridTransient: true,
        populateAdvancedSpectralExtensions: true,
      })
    );
    assert(isAxionikExpandedModel(doc), '11.11 multi-sample doc must pass v2 guard');
    assert(
      doc.spectralBySample !== undefined &&
        doc.spectralBySample['piano_C3.wav']?.partialCount === 128 &&
        doc.spectralBySample['piano_C5.wav']?.partialCount === 256,
      '11.11 spectralBySample must index each sample by basename with its own partialCount'
    );
    const f0 = doc.spectral.frames[0];
    assert(
      Array.isArray(f0.bandwidths) && f0.bandwidths.length === 128,
      '11.11 Loris per-partial bandwidths must match partialCount'
    );
    assert(
      Array.isArray(f0.formantEnvelopeDb) &&
        f0.formantEnvelopeDb.length === 24 &&
        Array.isArray(f0.residualBandsDb) &&
        f0.residualBandsDb.length === 24,
      '11.11 24-Bark formant envelope and DDSP residual must be populated'
    );
    assert(
      Array.isArray(f0.phases) &&
        f0.phases.length === 128 &&
        typeof f0.timeSec === 'number',
      '11.11 splice frame phases and timestamp must be populated'
    );
    assert(
      doc.regions[0].hybridTransient !== undefined &&
        doc.regions[0].hybridTransient.durationMs > 0 &&
        doc.regions[0].hybridTransient.crossfadeMs > 0,
      '11.11 regions must carry hybridTransient splice window'
    );
    assert(
      doc.regions[0].fadeCurve === 'spectral-morph' &&
        doc.regions[0].roundRobinGroup === 'rr-piano' &&
        doc.regions[1].trigger === 'release',
      '11.11 expressive Synth dispatcher parameters must be preserved'
    );
    console.log(
      '  [OK] 11.11 multi-sample spectralBySample, Loris/DDSP/24-Bark extensions, and hybridTransient verified'
    );
  }
}
