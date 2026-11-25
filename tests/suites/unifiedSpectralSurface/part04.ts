// Fase 38 — sección 8 (part04) de Unified Continuous Spectral Surface.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import {
  assert,
  buildUnifiedSpectralSurface,
  evaluateUnifiedSpectralSurface,
  makeSyntheticSpectralModel,
  runTest,
} from './kit.ts';
import type { AxionikRegion } from './kit.ts';

export function runPart04(): void {
  // 8. TempoSync Contract Persistence & Host BPM Time-Scaling (Resinator v2 Contract)
  runTest('buildUnifiedSpectralSurface persists tempoSync contract and evaluateUnifiedSpectralSurface scales frame timeSec with hostBpm without shifting pitch', () => {
    const loopSpectral = makeSyntheticSpectralModel({ f0Hz: 220, partialCount: 64, frameCount: 32 });
    const regions: AxionikRegion[] = [
      { id: 'loop_1', sampleRef: 'AcidLoop_120.wav', lowKey: 36, highKey: 96, rootKey: 60, lowVel: 1, highVel: 127 },
    ];

    const surface = buildUnifiedSpectralSurface({
      regions,
      primarySpectral: loopSpectral,
      spectralBySample: { 'AcidLoop_120.wav': loopSpectral },
      tempoSync: {
        enabled: true,
        sourceBpm: 120,
        targetBpm: 120,
        barCount: 2,
        timeSignature: [4, 4],
        grooveMode: 'slice_synced',
        sliceCount: 8,
      },
    });

    assert.ok(surface.tempoSync, 'Surface must persist tempoSync metadata');
    assert.equal(surface.tempoSync?.enabled, true);
    assert.equal(surface.tempoSync?.sourceBpm, 120);
    assert.equal(surface.tempoSync?.barCount, 2);

    const eval120 = evaluateUnifiedSpectralSurface(surface, { midiNote: 60, velocity: 100, hostBpm: 120 });
    const eval150 = evaluateUnifiedSpectralSurface(surface, { midiNote: 60, velocity: 100, hostBpm: 150 });

    assert.equal(eval120.tempoScaleFactor, 1);
    assert.ok(Math.abs((eval150.tempoScaleFactor ?? 1) - 150 / 120) < 1e-4, '150 BPM host has tempoScaleFactor = 150/120 = 1.25');
    assert.equal(eval120.targetF0Hz, eval150.targetF0Hz, 'Host BPM scaling must never shift pitch (targetF0Hz)');
    const lastIdx = eval120.frames.length - 1;
    assert.ok(
      Math.abs((eval150.frames[lastIdx].timeSec ?? 0) - (eval120.frames[lastIdx].timeSec ?? 0) * (120 / 150)) < 1e-3,
      'Frame timestamps must scale proportionally to sourceBpm / hostBpm (0.8x)'
    );
  });
}
