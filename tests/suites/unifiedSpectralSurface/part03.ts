// Fase 38 — secciones 6–7 (part03) de Unified Continuous Spectral Surface.
// Aserciones movidas tal cual; el entry las lanza en su orden original.

import {
  analyzeImportPreflight,
  assert,
  buildUnifiedSpectralSurface,
  evaluateUnifiedSpectralSurface,
  makeSyntheticSpectralModel,
  midiNoteToHz,
  runTest,
} from './kit.ts';
import type { AxionikRegion } from './kit.ts';

export function runPart03(): void {
  // 6. Accidental Intruder Sample Detection & Automatic Isolation
  runTest('buildUnifiedSpectralSurface detects an accidental sample from another instrument (timbral outlier) and isolates it during interpolation', () => {
    // 4 Piano samples (formant peak at Bark 6, warm body) + 1 accidental Trumpet/Snare intruder at F3 (key 53, formant peak at Bark 19 + noisy bandwidth)
    const pianoC3 = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(48), formantPeakBark: 6 });
    const pianoD3 = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(50), formantPeakBark: 6 });
    const pianoA3 = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(57), formantPeakBark: 6 });
    const pianoC4 = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(60), formantPeakBark: 6 });

    const intruderF3 = makeSyntheticSpectralModel({ f0Hz: midiNoteToHz(53), formantPeakBark: 20 });
    for (const fr of intruderF3.frames) {
      fr.bandwidths = fr.bandwidths?.map(() => 0.85);
      fr.formantEnvelopeDb = fr.formantEnvelopeDb?.map((_, b) => (b >= 18 ? -2 : -75));
    }

    const regions: AxionikRegion[] = [
      { id: 'p1', sampleRef: 'Piano_C3.wav', lowKey: 48, highKey: 49, rootKey: 48, lowVel: 1, highVel: 127 },
      { id: 'p2', sampleRef: 'Piano_D3.wav', lowKey: 50, highKey: 52, rootKey: 50, lowVel: 1, highVel: 127 },
      { id: 'intruder', sampleRef: 'Trumpet_F3.wav', lowKey: 53, highKey: 55, rootKey: 53, lowVel: 1, highVel: 127 },
      { id: 'p3', sampleRef: 'Piano_A3.wav', lowKey: 56, highKey: 58, rootKey: 57, lowVel: 1, highVel: 127 },
      { id: 'p4', sampleRef: 'Piano_C4.wav', lowKey: 59, highKey: 64, rootKey: 60, lowVel: 1, highVel: 127 },
    ];

    const surface = buildUnifiedSpectralSurface({
      regions,
      primarySpectral: pianoC3,
      spectralBySample: {
        'Piano_C3.wav': pianoC3,
        'Piano_D3.wav': pianoD3,
        'Trumpet_F3.wav': intruderF3,
        'Piano_A3.wav': pianoA3,
        'Piano_C4.wav': pianoC4,
      },
    });

    assert.ok(
      surface.outlierNodeIds?.includes('Trumpet_F3.wav'),
      `Expected Trumpet_F3.wav to be flagged in outlierNodeIds, got ${JSON.stringify(surface.outlierNodeIds)}`
    );

    // When playing F3 (midiNote 53) with default settings, the intruder is bypassed and interpolated from Piano_D3..Piano_A3
    const cleanEvalAtF3 = evaluateUnifiedSpectralSurface(surface, { midiNote: 53, velocity: 100 });
    const avgBandwidthClean =
      cleanEvalAtF3.frames[0].bandwidths!.reduce((a, b) => a + b, 0) / cleanEvalAtF3.frames[0].bandwidths!.length;
    assert.ok(avgBandwidthClean < 0.1, `Default evaluation must bypass noisy intruder (got bw=${avgBandwidthClean})`);

    // When explicitly setting includeOutliers: true, the intruder's timbre is included
    const rawEvalAtF3 = evaluateUnifiedSpectralSurface(surface, {
      midiNote: 53,
      velocity: 100,
      includeOutliers: true,
    });
    const avgBandwidthRaw =
      rawEvalAtF3.frames[0].bandwidths!.reduce((a, b) => a + b, 0) / rawEvalAtF3.frames[0].bandwidths!.length;
    assert.ok(avgBandwidthRaw > 0.5, `includeOutliers=true must evaluate the intruder node (got bw=${avgBandwidthRaw})`);
  });

  // 7. Preflight Mode-Aware Continuous Coverage & Intruder Sample Warning
  runTest('analyzeImportPreflight reports continuous surface calibration in Extended mode and warns on intruder sample names', () => {
    const report = analyzeImportPreflight(
      {
        presetName: 'Grand Piano Set',
        modelName: 'GrandPiano',
        format: 'sfz',
        formatLabel: 'SFZ Instrument',
        detectedCategory: 'Piano',
        suggestedParameterSet: 0,
        isSliceChain: false,
        isEncrypted: false,
        audioBuffers: new Map([
          ['Piano_C2.wav', new ArrayBuffer(64)],
          ['Piano_C3.wav', new ArrayBuffer(64)],
          ['Piano_C4.wav', new ArrayBuffer(64)],
          ['Piano_C5.wav', new ArrayBuffer(64)],
          ['Snare_D3.wav', new ArrayBuffer(64)],
        ]),
        regions: [
          { id: 'pr1', samplePath: 'Piano_C2.wav', sampleName: 'Piano_C2.wav', lowKey: 36, highKey: 36, rootKey: 36, lowVel: 1, highVel: 127, detuneCents: 0, volumeDb: 0, pan: 0, loopMode: 'no_loop', loopStart: 0, loopEnd: 0 },
          { id: 'pr2', samplePath: 'Piano_C3.wav', sampleName: 'Piano_C3.wav', lowKey: 48, highKey: 48, rootKey: 48, lowVel: 1, highVel: 127, detuneCents: 0, volumeDb: 0, pan: 0, loopMode: 'no_loop', loopStart: 0, loopEnd: 0 },
          { id: 'pr3', samplePath: 'Piano_C4.wav', sampleName: 'Piano_C4.wav', lowKey: 60, highKey: 60, rootKey: 60, lowVel: 1, highVel: 127, detuneCents: 0, volumeDb: 0, loopMode: 'no_loop', pan: 0, loopStart: 0, loopEnd: 0 },
          { id: 'pr4', samplePath: 'Piano_C5.wav', sampleName: 'Piano_C5.wav', lowKey: 72, highKey: 72, rootKey: 72, lowVel: 1, highVel: 127, detuneCents: 0, volumeDb: 0, pan: 0, loopMode: 'no_loop', loopStart: 0, loopEnd: 0 },
          { id: 'pr5', samplePath: 'Snare_D3.wav', sampleName: 'Snare_D3.wav', lowKey: 50, highKey: 50, rootKey: 50, lowVel: 1, highVel: 127, detuneCents: 0, volumeDb: 0, pan: 0, loopMode: 'no_loop', loopStart: 0, loopEnd: 0 },
        ],
      },
      'extended'
    );

    const coverageIssue = report.issues.find((i) => i.code === 'WARN_KEYBED_GAPS');
    assert.ok(coverageIssue, 'Should include coverage info item');
    assert.equal(coverageIssue?.severity, 'info', 'In extended mode, coverage gaps are info-only');
    assert.ok(
      coverageIssue?.title.includes('Superficie Espectral Continua'),
      'Extended mode message must explain that only (Nota, Velocidad) points are needed'
    );

    const intruderIssue = report.issues.find((i) => i.code === 'WARN_INTRUDER_SAMPLE');
    assert.ok(intruderIssue, 'Must detect Snare_D3.wav as a likely intruder sample inside the Piano set');
  });
}
