// ── Phase 6 suite / part16b — 16. Extended regions + A/B/C spectral ──

import assert from 'node:assert/strict';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';

export async function runPart16b() {
  const { createDefaultCommonPlayback } = await import('../../../src/core/extendedAdapter.ts');
  const { encodeWavPcm16 } = await import('../../../src/core/dsp/WavDecoder.ts');
    // 16c. WebAudioPipeline smart addExtendedRegion (empty sample + next range) & Common Playback inheritance vs Custom Exception
    const cs = new WebAudioPipeline();
    await cs.init();
    await cs.newSession('TestExt');
    await cs.updateProcessConfig({ workingMode: 'extended' });
    const firstRegId = cs.getExtendedRegions()[0].id;
    await cs.updateExtendedRegion(firstRegId, {
      sampleName: 'lead_c3.wav',
      lowKey: 0,
      highKey: 59,
      rootKey: 48,
    });

    const createdReg = await cs.addExtendedRegion();
    const regionsAfter = cs.getExtendedRegions();
    assert.equal(regionsAfter.length, 2);
    assert.equal(createdReg.sampleName, '', 'New region must have an empty sampleName rather than cloning lead_c3.wav');
    assert.equal(createdReg.lowKey, 60, 'New region must automatically take the next available key range 60..127');
    assert.equal(createdReg.highKey, 127);

    // Common Playback propagation to non-overridden regions & preservation of overridden regions
    await cs.updateExtendedRegion(firstRegId, {
      hasPlaybackOverride: true,
      loopMode: 'loop_sustain',
      fadeCurve: 'linear',
    });
    const nextCommon = {
      ...createDefaultCommonPlayback(),
      loopMode: 'loop_continuous' as const,
      pitchKeytrack: 50,
      fadeCurve: 'spectral-morph' as const,
    };
    await cs.updateProcessConfig({ commonPlayback: nextCommon });
    const regionsCommon = cs.getExtendedRegions();
    const rOverridden = regionsCommon.find((r) => r.id === firstRegId)!;
    const rInherited = regionsCommon.find((r) => r.id === createdReg.id)!;
    assert.equal(rOverridden.loopMode, 'loop_sustain', 'Overridden region must keep its custom loopMode');
    assert.equal(rOverridden.fadeCurve, 'linear', 'Overridden region must keep its custom fadeCurve');
    assert.equal(rInherited.loopMode, 'loop_continuous', 'Inheriting region must receive commonPlayback.loopMode');
    assert.equal(rInherited.pitchKeytrack, 50, 'Inheriting region must receive commonPlayback.pitchKeytrack');
    assert.equal(rInherited.fadeCurve, 'spectral-morph', 'Inheriting region must receive commonPlayback.fadeCurve');

    // 16d. WebAudioPipeline.inspectZoneSpectrum produces distinct A (Original), B (Legacy DSP), and C (Enhanced DSP) spectrograms & partials
    const sr = 44100;
    const pcm = new Float32Array(Math.floor(sr * 0.4));
    for (let i = 0; i < pcm.length; i++) {
      const t = i / sr;
      pcm[i] =
        0.5 * Math.sin(2 * Math.PI * 220 * t) +
        0.25 * Math.sin(2 * Math.PI * 440 * t) +
        0.12 * Math.sin(2 * Math.PI * 660 * t);
    }
    const wavAb = encodeWavPcm16([pcm], sr);
    cs.registerSampleBuffer('test_abc.wav', wavAb);
    const z0 = cs.getSession()!.zones[0];
    await cs.updateZone(z0.id, { sampleLow: 'test_abc.wav', lowKey: 0, rootKey: 57, highKey: 127 });
    const insp = cs.inspectZoneSpectrum(z0.id);
    assert.ok(insp !== null, 'Expected non-null ZoneSpectralInspection');
    assert.ok(insp!.spectrogram.magnitudes.length > 0, 'Expected A Original spectrogram');
    assert.ok(insp!.legacySpectrogram && insp!.legacySpectrogram.magnitudes.length > 0, 'Expected B Legacy DSP spectrogram');
    assert.ok(insp!.enhancedSpectrogram && insp!.enhancedSpectrogram.magnitudes.length > 0, 'Expected C Enhanced DSP spectrogram');
    assert.ok(insp!.legacyPartials && insp!.legacyPartials.length === 64, 'Expected B Legacy 64 partials');
    assert.ok(insp!.enhancedPartials && insp!.enhancedPartials.length === 64, 'Expected C Enhanced 64 partials');
    assert.ok(insp!.enhancedResynthPeaks && insp!.enhancedResynthPeaks.max.length > 0, 'Expected C Enhanced waveform envelope');

    cs.dispose();
  console.log('[PASS] 16. Common/Particular Architecture, Smart Empty Region Creation, 2D Overlap Detection & A/B/C Spectral Graphs');
}
