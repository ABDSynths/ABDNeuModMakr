// ── Phase 25 suite / part04 — tests 10..11 (BatchQueue + AI Denoise gating) ──

import { assert, generateSyntheticDrumLoop, test } from './kit.ts';
import { encodePcm16Wav } from '../../../src/core/dsp/WavDecoder.ts';
import { BatchQueue } from '../../../src/core/batch/BatchQueue.ts';
import { resolveAiActionDeclaration } from '../../../src/core/ai/aiHonesty.ts';
import { DEFAULT_AI_ASSISTANCE_CONFIG } from '../../../src/core/types.ts';
import type { BatchModelCandidate } from '../../../src/core/batch/types.ts';

export function runPart04(): void {
  // 10. Stage-Grouped Queue Execution (Phase-by-phase across all jobs)
  test('BatchQueue executes all jobs stage-by-stage in stage-grouped mode', async () => {
    const pcm1 = generateSyntheticDrumLoop(44100, 0.25);
    const wav1 = encodePcm16Wav(pcm1, 44100, { rootKey: 60 });
    const pcm2 = generateSyntheticDrumLoop(44100, 0.25);
    const wav2 = encodePcm16Wav(pcm2, 44100, { rootKey: 64 });

    const jobs: BatchModelCandidate[] = [
      {
        id: 'job_stage_1',
        name: 'Stage Test Lead',
        slug: 'stage_test_lead',
        sourceType: 'folder-pack',
        sourceOrigin: 'Lead_C4.wav',
        zoneCount: 1,
        detectedCategory: 'Lead',
        suggestedParameterSet: 0,
        suggestedComplexity: 2,
        status: 'pending',
        progressPct: 0,
        files: [{ name: 'Lead_C4.wav', buffer: wav1 }],
      },
      {
        id: 'job_stage_2',
        name: 'Stage Test Pad',
        slug: 'stage_test_pad',
        sourceType: 'folder-pack',
        sourceOrigin: 'Pad_E4.wav',
        zoneCount: 1,
        detectedCategory: 'Pad',
        suggestedParameterSet: 2,
        suggestedComplexity: 2,
        status: 'pending',
        progressPct: 0,
        files: [{ name: 'Pad_E4.wav', buffer: wav2 }],
      },
    ];

    const queue = new BatchQueue();
    queue.setJobs(jobs);

    const visitedStages: number[] = [];
    queue.on((ev, data) => {
      if (ev === 'stage-start' && data && typeof (data as any).stage === 'number') {
        visitedStages.push((data as any).stage);
      }
    });

    const summary = await queue.start({
      targetFormat: 'dual',
      destination: 'zip-master',
      destinationSublibrary: 'Default',
      complexityStrategy: 2,
      dspAlgorithm: 'legacy',
      autoAcousticClassification: false,
      executionOrder: 'stage-grouped',
      stagePipelineVramSafety: true,
    });

    assert.equal(summary.succeeded, 2, 'Both jobs should complete in stage-grouped mode');
    assert.deepEqual(visitedStages, [1, 2, 3, 4, 5], 'Must traverse stages 1 -> 2 -> 3 -> 4 -> 5 in order');
    assert.ok(summary.masterZipBytes && summary.masterZipBytes.byteLength > 0, 'Must generate master ZIP output');
  });

  // 11. AI Denoise readiness gating (DeepFilterNet 3 enabled OR Cloud BYOK LLM API key configured)
  test('resolveAiActionDeclaration enforces AI Denoise readiness (DeepFilterNet 3 or Cloud LLM API key)', () => {
    // Case A: Neither local DeepFilterNet enabled nor Cloud LLM configured -> requires fallback consent
    const disabledDecl = resolveAiActionDeclaration('recorder-ai-denoise', {
      isBridgeConnected: false,
      isCloudReady: false,
      aiConfig: { ...DEFAULT_AI_ASSISTANCE_CONFIG, enabled: false, denoise: 'dsp' },
    });
    assert.equal(disabledDecl.isPrimaryAvailable, false);
    assert.equal(disabledDecl.requiresFallbackConsent, true);

    // Case B: Local DeepFilterNet 3 stage enabled + Bridge connected + model ready -> ready without fallback consent
    const bridgeReadyDecl = resolveAiActionDeclaration('recorder-ai-denoise', {
      isBridgeConnected: true,
      isDenoiseModelReady: true,
      isCloudReady: false,
      aiConfig: { ...DEFAULT_AI_ASSISTANCE_CONFIG, enabled: true, denoise: 'ai' },
    });
    assert.equal(bridgeReadyDecl.isPrimaryAvailable, true);
    assert.equal(bridgeReadyDecl.requiresFallbackConsent, false);

    // Case C: Cloud BYOK LLM API key configured does NOT fake audio denoiser -> requires fallback consent
    const cloudReadyDecl = resolveAiActionDeclaration('recorder-ai-denoise', {
      isBridgeConnected: false,
      isCloudReady: true,
      activeTextLlmProvider: 'gemini-cloud',
      aiConfig: { ...DEFAULT_AI_ASSISTANCE_CONFIG, enabled: false, denoise: 'dsp' },
    });
    assert.equal(cloudReadyDecl.isPrimaryAvailable, false);
    assert.equal(cloudReadyDecl.requiresFallbackConsent, true);
  });
}
