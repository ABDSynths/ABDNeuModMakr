// ── phase47Copilot / part05 — herramientas Neuron reales + CopilotUndoStack ──

import { strict as assert } from 'node:assert';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import { buildSessionContext } from '../../../src/core/ai/copilot/sessionContextBuilder.ts';
import { createNeuronToolsCatalog } from '../../../src/core/ai/copilot/neuronToolsCatalog.ts';
import { copilotUndoStack } from '../../../src/core/ai/copilot/copilotUndoStack.ts';
import { test } from './kit.ts';

export async function runPart05(): Promise<void> {
  await test('Test 5 — Neuron Tools Execution, Coverage Validation & CopilotUndoStack', async () => {
    const pipeline = new WebAudioPipeline();
    await pipeline.init();
    await pipeline.newSession('InitModel');

    // Clear any previous undo operations
    copilotUndoStack.clear();

    const session = pipeline.getSession();
    assert.ok(session, 'Session must exist');

    // Setup zones with a gap in MIDI coverage: Zone 0 (0..59) and Zone 1 (65..127) -> Gap is 60..64
    session.zones = [
      {
        id: 'z-low',
        lowKey: 0,
        highKey: 59,
        rootKey: 36,
        sampleLow: 'test_low.wav',
        sampleHigh: null,
        velSplit: 64,
        detune: 0,
        volume: 0,
        pan: 0,
      },
      {
        id: 'z-high',
        lowKey: 65,
        highKey: 127,
        rootKey: 72,
        sampleLow: 'test_high.wav',
        sampleHigh: null,
        velSplit: 64,
        detune: 0,
        volume: 0,
        pan: 0,
      },
    ];
    session.processConfig.modelName = 'InitModel';
    session.processConfig.parameterSet = 0;
    session.processConfig.complexity = 1;

    // Setup restore handler for undo stack
    copilotUndoStack.setRestoreHandler(async (snapshotJson: string) => {
      try {
        const loaded = await pipeline.loadSessionFromJson(snapshotJson);
        return Boolean(loaded);
      } catch {
        return false;
      }
    });

    // Verify sessionContextBuilder detects the coverage gap
    const initialCtx = buildSessionContext(pipeline, 'es');
    assert.strictEqual(initialCtx.stateSnapshot.modelName, 'InitModel');
    assert.ok(
      initialCtx.stateSnapshot.coverageIssuesCount > 0,
      'Should detect coverage issues for gap 60..64'
    );

    // Create tools catalog
    const tools = createNeuronToolsCatalog(pipeline);
    const setModelConfigTool = tools.find((t) => t.name === 'setModelConfig');
    const repairMidiCoverageTool = tools.find((t) => t.name === 'repairMidiCoverage');

    assert.ok(setModelConfigTool, 'setModelConfig tool must exist');
    assert.ok(repairMidiCoverageTool, 'repairMidiCoverage tool must exist');

    // 1. Execute setModelConfig with valid params
    await setModelConfigTool.execute({
      modelName: 'KalimbaPro',
      parameterSet: 3,
      complexity: 7,
    });

    assert.strictEqual(session.processConfig.modelName, 'KalimbaPro');
    assert.strictEqual(session.processConfig.parameterSet, 3);
    assert.strictEqual(session.processConfig.complexity, 7);
    assert.ok(copilotUndoStack.canUndo(), 'copilotUndoStack should have an undo entry');

    // 2. Execute repairMidiCoverage
    await repairMidiCoverageTool.execute({});

    // Validate coverage is fully repaired
    const coverageIssuesAfter = pipeline.validateCoverage();
    assert.strictEqual(
      coverageIssuesAfter.length,
      0,
      'repairMidiCoverage should fix all coverage gaps'
    );

    // 3. Test Undo: Revert repairMidiCoverage
    const undoneRepair = await copilotUndoStack.undoLast();
    assert.strictEqual(undoneRepair.ok, true);

    // 4. Test Undo: Revert setModelConfig
    const undoneConfig = await copilotUndoStack.undoLast();
    assert.strictEqual(undoneConfig.ok, true);

    const revertedSession = pipeline.getSession();
    assert.ok(revertedSession, 'Reverted session must exist');
    assert.strictEqual(revertedSession.processConfig.modelName, 'InitModel');
    assert.strictEqual(revertedSession.processConfig.parameterSet, 0);
    assert.strictEqual(revertedSession.processConfig.complexity, 1);
  });
}
