// ── Phase 6 suite / part05 — 5–6. waveforms, audioPreview (headless) ──

import assert from 'node:assert/strict';
import { AudioPreviewService } from '../../../src/core/audioPreview.ts';
import { buildZoneRibbonWaveforms, computeNormalizedEnvelope, emptyRibbonWaveforms, getSampleEnvelope } from '../../../src/core/waveforms.ts';

export async function runPart05() {
  // ── 5. waveforms ────────────────────────────────────────
  {
    assert.deepEqual(computeNormalizedEnvelope(new Float32Array([1, 1, 1, 1]), 4), [1, 1, 1, 1]);
    assert.deepEqual(computeNormalizedEnvelope(new Float32Array(8), 4), [0, 0, 0, 0]);
    assert.deepEqual(computeNormalizedEnvelope(new Float32Array(0), 4), [0, 0, 0, 0]);

    assert.deepEqual(emptyRibbonWaveforms(), {
      lowOriginal: [],
      highOriginal: null,
      processed: null,
      hasProcessed: false,
    });

    const noModel = buildZoneRibbonWaveforms({
      lowOriginal: [0.5],
      highOriginal: null,
      resynthMono: null,
      hasModelBinaries: false,
    });
    assert.equal(noModel.processed, null);
    assert.equal(noModel.hasProcessed, false);

    const withResynth = buildZoneRibbonWaveforms({
      lowOriginal: [],
      highOriginal: null,
      resynthMono: new Float32Array(256).fill(0.5),
      hasModelBinaries: false,
    });
    assert.equal(withResynth.processed?.length, 64);
    assert.equal(withResynth.hasProcessed, true);

    const lossless = buildZoneRibbonWaveforms({
      lowOriginal: [],
      highOriginal: null,
      resynthMono: null,
      hasModelBinaries: true,
    });
    assert.equal(lossless.processed, null);
    assert.equal(lossless.hasProcessed, true);

    const store = { buffers: new Map<string, ArrayBuffer>(), cache: new Map<string, number[]>() };
    assert.deepEqual(getSampleEnvelope(store, null), []);
    const env = getSampleEnvelope(store, 'Test_C4.wav');
    assert.equal(env.length, 64);
    assert.strictEqual(getSampleEnvelope(store, 'Test_C4.wav'), env);
  }
  console.log('[PASS] 5. waveforms envelopes + ribbon payload builder');

  // ── 6. audioPreview (headless) ──────────────────────────
  {
    let ensureCalls = 0;
    let bufferCalls = 0;
    const svc = new AudioPreviewService({
      getZone: () => undefined,
      getFirstZone: () => undefined,
      getSampleBuffer: () => {
        bufferCalls++;
        return undefined;
      },
      setSampleBuffer: () => {},
      getResynthMono: () => undefined,
      ensureSpectrum: () => {
        ensureCalls++;
      },
    });
    const idle = svc.getRealtimeSpectrum();
    assert.equal(idle.isPlaying, false);
    assert.equal(idle.rmsDb, -96);
    assert.equal(idle.bins.length, 64);
    assert.equal(idle.mode, null);

    svc.stopAudition(); // must not throw headless
    await svc.auditionSample('x.wav', 60);
    await svc.auditionZoneComparison('missing', 'resynthesis');
    assert.equal(bufferCalls, 0);
    assert.equal(ensureCalls, 0);
    svc.disposeAudio();
  }
  console.log('[PASS] 6. audioPreview headless safety (no AudioContext in Node)');
}
