// ── Phase 31 suite / part05 — Common Data Dictionary v2.0 (ABDShared) ──

import assert from 'node:assert/strict';
import { MidiTranslationEngine } from '../../../vendor/@abdsynths/shared/Contracts/MidiTranslationEngine.ts';
import samplerSpec from '../../../vendor/@abdsynths/shared/Contracts/sampler_voice_parameter_spec.json' with { type: 'json' };
import { test } from './kit.ts';

export async function runPart05(): Promise<void> {
  await test('ABDShared Common Data Dictionary v2.0 (sampler_voice_parameter_spec + MidiTranslationEngine)', async () => {
    const engine = new MidiTranslationEngine(samplerSpec as any);
    assert.equal(MidiTranslationEngine.getParameterIds().length, 49);

    // SymBipolar hardware zero-center (wire 64 -> 0.0 physical)
    const panDef = engine.getMeta('MasterPan')!;
    assert.ok(panDef);
    assert.equal(panDef.id, 'masterPan');
    assert.ok(Math.abs(engine.wireToDomain('masterPan', 64)) < 1e-9);
    assert.equal(engine.domainToWire('masterPan', 0), 64);
    assert.ok(Math.abs(engine.wireToDomain('masterPan', 0) - (-1.0)) < 1e-9);
    assert.ok(Math.abs(engine.wireToDomain('masterPan', 127) - 1.0) < 1e-9);

    // Exponential curve: 0.001 * exp(11.512925464970229 * t) -> [0.001 .. 100.0] s
    const atkDef = engine.getMeta('AmpEnvAttack')!;
    assert.equal(atkDef.id, 'ampEnvAttackSec');
    const atkMin = engine.normalizedToDomain('ampEnvAttackSec', 0);
    const atkMid = engine.normalizedToDomain('ampEnvAttackSec', 0.5);
    const atkMax = engine.normalizedToDomain('ampEnvAttackSec', 1);
    assert.ok(Math.abs(atkMin - 0.001) < 1e-6);
    assert.ok(Math.abs(atkMid - Math.sqrt(0.001 * 100)) < 1e-3);
    assert.ok(Math.abs(atkMax - 100) < 1e-2);
    assert.ok(Math.abs(engine.domainToNormalized('ampEnvAttackSec', atkMid) - 0.5) < 1e-6);
  });
}
