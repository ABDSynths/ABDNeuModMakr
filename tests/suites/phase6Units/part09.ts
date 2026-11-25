// ── Phase 6 suite / part09 — 9–10. workingMode extended + updateProcessConfig history guard ──

import assert from 'node:assert/strict';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';

export async function runPart09() {
  // ── 9. workingMode extended (freely selectable under any targetFormat) ──
  {
    const p = new WebAudioPipeline();
    await p.init();
    await p.newSession('ExtMode');

    // Freely enable extended under default 'dual' targetFormat
    p.updateProcessConfig({ workingMode: 'extended' });
    assert.equal(p.getSession()?.processConfig.workingMode, 'extended');
    assert.ok((p.getSession()?.extendedRegions?.length ?? 0) >= 1);

    // velSplit honored in extended…
    const zid = p.getSession()!.zones[0].id;
    await p.updateZone(zid, { velSplit: 100 });
    assert.equal(p.getSession()!.zones[0].velSplit, 100);

    // Switching targetFormat to legacy-neuron keeps workingMode: 'extended' (decoupled creation vs export)
    p.updateProcessConfig({ targetFormat: 'legacy-neuron' });
    assert.equal(p.getSession()?.processConfig.workingMode, 'extended');

    // Switching back to classic forces 64 on classic zone edits
    p.updateProcessConfig({ workingMode: 'classic' });
    assert.equal(p.getSession()?.processConfig.workingMode, 'classic');
    await p.updateZone(zid, { velSplit: 100 });
    assert.equal(p.getSession()!.zones[0].velSplit, 64);

    // Session JSON preserves workingMode: 'extended' under any targetFormat
    p.updateProcessConfig({ targetFormat: 'dual', workingMode: 'extended' });
    const exported = JSON.parse(p.exportSessionJson());
    assert.equal(exported.session.processConfig.workingMode, 'extended');
    const reloaded = await p.loadSessionFromJson(JSON.stringify(exported));
    assert.equal(reloaded.processConfig.workingMode, 'extended');

    p.dispose();
  }
  console.log('[PASS] 9. workingMode extended free toggle, velSplit honor/force, JSON roundtrip');

  // ── 10. updateProcessConfig validates BEFORE recording history ──
  {
    const p = new WebAudioPipeline();
    await p.init();
    await p.newSession('HistGuard');
    assert.equal(p.getHistoryState().canUndo, false);

    // Rejected invalid workingMode must not leave a phantom undo step
    assert.throws(
      () => p.updateProcessConfig({ workingMode: 'bogus' as unknown as 'classic' }),
      /Invalid workingMode/
    );
    assert.equal(p.getHistoryState().canUndo, false);

    // Accepted change records exactly one step and undo restores previous state
    p.updateProcessConfig({ targetFormat: 'modern-neural' });
    assert.equal(p.getHistoryState().canUndo, true);
    p.undo();
    assert.equal(p.getHistoryState().canUndo, false);
    assert.equal(p.getSession()?.processConfig.targetFormat, 'dual');

    p.dispose();
  }
  console.log('[PASS] 10. updateProcessConfig history-after-validation');
}
