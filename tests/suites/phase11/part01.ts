// ── Phase 11 suite / part01 — 11.1 documento clásico-equivalente y 11.2 caps ──

import { isAxionikExpandedModel } from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import { buildAxionikExpandedModel } from '../../../src/core/expandedModelWriter.ts';
import { assert, makeBaseInput, makeRegion, makeSpectral } from './kit.ts';

export async function runPart01(): Promise<void> {
  // 11.1 Documento clásico-equivalente válido (64 parciales, sin extras).
  {
    const doc = buildAxionikExpandedModel(makeBaseInput());
    assert(isAxionikExpandedModel(doc), '11.1 doc must pass the v2 guard');
    assert(doc.schemaVersion === '2.0.0', '11.1 schemaVersion must be 2.0.0');
    assert(doc.spectral.partialCount === 64, '11.1 partialCount must be 64');
    assert(doc.spectral.frameCount === 4, '11.1 frameCount must be 4');
    assert(
      doc.spectral.frames.length === 4 &&
        doc.spectral.frames[0].amps.length === 64,
      '11.1 frames must carry 64 amps each'
    );
    assert(
      doc.identity.requiredCaps.length === 0,
      `11.1 classic-equivalent doc must require no caps (got ${doc.identity.requiredCaps})`
    );
    assert(
      doc.identity.engineMin === 'expanded',
      '11.1 default engineMin must be expanded-v1'
    );
    assert(doc.identity.modelName === 'TESTMODEL11', '11.1 11-char modelName kept');
    assert(
      typeof doc.identity.slug === 'string' && doc.identity.slug.length > 0,
      '11.1 slug must be non-empty'
    );
    assert(
      doc.regions[0].sampleRef === 'piano_C4.wav',
      '11.1 sampleRef must be the basename'
    );
    assert(doc.regions[0].pan === 1, '11.1 pan +50 must normalize to 1');
    assert(
      doc.articulation.filters[0].type === 'legacy-neuron' &&
        doc.articulation.filters[0].bypass === false,
      '11.1 classic filter must map to a non-bypassed legacy-neuron block'
    );
    assert(
      doc.articulation.fxChain.length === 0,
      '11.1 classic doc must have an empty fxChain'
    );
    const lowPan = buildAxionikExpandedModel(
      makeBaseInput({ regions: [makeRegion({ pan: -50 })] })
    );
    assert(lowPan.regions[0].pan === -1, '11.1 pan -50 must normalize to -1');
    console.log('  [OK] 11.1 classic-equivalent v2 document builds and validates');
  }

  // 11.2 Derivación de caps HD + morph + latent + surround + IA + formante.
  {
    const doc = buildAxionikExpandedModel(
      makeBaseInput({
        spectral: makeSpectral(128, 8),
        pitchTrackHz: [110, 111, 112, 113, 114, 115, 116, 117],
        formantProfileSt: [0, 1, 2, 1, 0, -1, -2, -1],
        morphSpace: {
          dims: 2,
          points: [{ x: 0, y: 0 }],
          latentRef: { dims: 8, codec: 'test-v1', dataRef: 'latent.bin' },
        },
        regions: [makeRegion({ numChannels: 4 })],
        expandedFilters: [
          { id: 'f1', type: 'ladder-v2', cutoffHz: 4000, resonance: 0.4 },
        ],
        expandedFx: [{ id: 'rev', type: 'plate-v2', mix: 0.3 }],
        aiSteps: [
          {
            stage: 'separation',
            provider: 'test-provider',
            model: 'test-model-1',
            params: {},
          },
        ],
        hasHybridTransient: true,
      })
    );
    assert(doc.spectral.partialCount === 128, '11.2 partialCount must be 128');
    assert(doc.analysis.algorithm === 'hd', '11.2 algorithm must be hd');
    for (const cap of [
      'hd-spectral',
      'formant-pitch-split',
      'morph-2d',
      'latent-ref',
      'surround',
      'hybrid-transient',
      'filter-v2',
      'fx-v2',
      'ai-provenance',
    ] as const) {
      assert(
        doc.identity.requiredCaps.includes(cap),
        `11.2 requiredCaps must include ${cap}`
      );
    }
    assert(
      (doc.aiChain?.length ?? 0) === 1,
      '11.2 aiChain must carry the AI step'
    );
    console.log('  [OK] 11.2 full-feature doc derives every requiredCap');
  }
}
