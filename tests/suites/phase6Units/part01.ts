// ── Phase 6 suite / part01 — 1–4. DspMath, SessionHistory, sampleNaming, sessionFactory ──

import assert from 'node:assert/strict';
import { clamp, linearToDb } from '../../../src/core/dsp/DspMath.ts';
import { SessionHistory } from '../../../src/core/sessionHistory.ts';
import { createInitialSession, createZone, nextZoneId } from '../../../src/core/sessionFactory.ts';
import { DEFAULT_MODEL_NAMES, deriveModelNameFromSample, parseRootKeyFromFilename, parseSampleFilenameByName } from '../../../src/core/sampleNaming.ts';
import type { ProcessConfig } from '../../../src/core/types.ts';

function testConfig(): ProcessConfig {
  return {
    modelNumber: 0,
    modelName: 'T',
    complexity: 8,
    parameterSet: 0,
    targetFormat: 'dual',
  };
}

export async function runPart01() {
  // ── 1. DspMath ──────────────────────────────────────────
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(99, 0, 10), 10);
  assert.equal(clamp(0.125, 0.125, 8.0), 0.125);
  assert.equal(linearToDb(1), 0);
  assert.ok(Math.abs(linearToDb(0.5) - -6.0206) < 1e-3);
  assert.equal(linearToDb(0), -120);
  assert.equal(linearToDb(-2), -120);
  assert.equal(linearToDb(1e-6), -120);
  assert.equal(linearToDb(0, -96, 1e-5), -96);
  console.log('[PASS] 1. DspMath clamp + linearToDb (floors, eps boundaries)');

  // ── 2. SessionHistory ───────────────────────────────────
  {
    const h = new SessionHistory();
    assert.equal(h.getState().canUndo, false);
    assert.equal(h.getState().canRedo, false);

    const doc = { zones: [createZone(0, 60, 127, null)], processConfig: testConfig() };
    assert.equal(h.push(doc, 'Step 1'), true);
    assert.equal(h.getState().undoCount, 1);
    assert.equal(h.getState().undoLabel, 'Step 1');

    // Rapid same-key push coalesces (slider drags collapse to one step)
    assert.equal(h.push(doc, 'Step 1b', 'slider'), true);
    assert.equal(h.push(doc, 'Step 1c', 'slider'), false);
    assert.equal(h.getState().undoCount, 2);

    // Entries hold clones, not live references
    doc.zones[0].rootKey = 99 as never;
    const undone = h.undo({ zones: [], processConfig: testConfig() });
    assert.ok(undone);
    assert.equal(undone.label, 'Step 1b');
    assert.notEqual(undone.zones[0]?.rootKey, 99);
    assert.equal(h.getState().canRedo, true);

    const redone = h.redo({ zones: [], processConfig: testConfig() });
    assert.ok(redone);
    assert.equal(h.getState().canRedo, false);

    // Cap at 50
    const h2 = new SessionHistory();
    for (let i = 0; i < 55; i++) {
      h2.push({ zones: [], processConfig: testConfig() }, `s${i}`);
    }
    assert.equal(h2.getState().undoCount, 50);

    h2.clear();
    assert.equal(h2.getState().canUndo, false);
    const emptyDoc = { zones: [], processConfig: testConfig() };
    assert.equal(h2.undo(emptyDoc), null);
    assert.equal(h2.redo(emptyDoc), null);
  }
  console.log('[PASS] 2. SessionHistory push/undo/redo, coalescing, 50-cap, clone isolation');

  // ── 3. sampleNaming ─────────────────────────────────────
  {
    const hart = parseSampleFilenameByName('Flute_72_68_v2.aif', 60);
    assert.equal(hart.rootKey, 72);
    assert.equal(hart.lowKey, 68);
    assert.equal(hart.velocityLayer, 2);
    assert.equal(hart.isHighVelocity, true);

    const hartLow = parseSampleFilenameByName('Flute_72_68.aif', 60);
    assert.equal(hartLow.velocityLayer, 1);
    assert.equal(hartLow.isHighVelocity, false);

    const named = parseSampleFilenameByName('Piano_C3.wav', 60);
    assert.equal(named.rootKey, 48);
    assert.equal(named.lowKey, 48);
    assert.equal(named.velocityLayer, 1);

    const fallback = parseSampleFilenameByName('NoNotesHere.wav', 42);
    assert.equal(fallback.rootKey, 42);

    assert.equal(parseRootKeyFromFilename('Bass_C2.wav', 60), 36);
    assert.equal(parseRootKeyFromFilename('Cellos_F#3.wav', 60), 54);

    assert.equal(deriveModelNameFromSample('Flute_72_68_v2.aif'), 'Flute');
    assert.equal(deriveModelNameFromSample('Piano_C3.wav'), 'Piano');
    assert.ok(deriveModelNameFromSample('AVeryLongModelNameHere_C4.wav').length <= 11);

    assert.ok(DEFAULT_MODEL_NAMES.has('NewModel'));
    assert.ok(DEFAULT_MODEL_NAMES.has(''));
    assert.ok(!DEFAULT_MODEL_NAMES.has('Flute'));
  }
  console.log('[PASS] 3. sampleNaming Hartmann/note/fallback parsing + model-name derivation');

  // ── 4. sessionFactory ───────────────────────────────────
  {
    const z = createZone(0, 60, 127, 'Piano_C3.wav');
    assert.equal(z.lowKey, 0);
    assert.equal(z.rootKey, 60);
    assert.equal(z.highKey, 127);
    assert.equal(z.sampleLow, 'Piano_C3.wav');
    assert.equal(z.sampleHigh, null);
    assert.equal(z.velSplit, 64);
    assert.notEqual(z.id, nextZoneId());

    const s = createInitialSession('Unit');
    assert.equal(s.name, 'Unit');
    assert.equal(s.zones.length, 1);
    assert.equal(s.zones[0].lowKey, 0);
    assert.equal(s.zones[0].highKey, 127);
    assert.equal(s.dirty, false);
    assert.equal(s.processConfig.modelName, 'NewModel');
  }
  console.log('[PASS] 4. sessionFactory zone/session constructors');
}
