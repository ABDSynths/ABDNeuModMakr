// ── Phase 11 suite / part02 — 11.3 preflight OK, 11.4 sin caps, 11.5 motores antiguos ──

import {
  buildAxionikExpandedModel,
  preflightExpandedModelForAxionik,
} from '../../../src/core/expandedModelWriter.ts';
import { assert, FULL_CAPS_ENGINE, makeBaseInput, makeSpectral } from './kit.ts';

export async function runPart02(): Promise<void> {
  // 11.3 Preflight OK con motor completo.
  {
    const doc = buildAxionikExpandedModel(
      makeBaseInput({ spectral: makeSpectral(128, 8) })
    );
    const report = preflightExpandedModelForAxionik(doc, FULL_CAPS_ENGINE);
    assert(report.ok, `11.3 preflight must pass (${report.errors})`);
    assert(
      report.missingCaps.length === 0,
      '11.3 no caps may be missing on a full engine'
    );
    console.log('  [OK] 11.3 preflight passes on a full-capability engine');
  }

  // 11.4 Preflight bloquea sin caps (adaptar o bloquear, nunca corromper).
  {
    const doc = buildAxionikExpandedModel(
      makeBaseInput({
        spectral: makeSpectral(128, 8),
        expandedFx: [{ id: 'rev', type: 'plate-v2', mix: 0.3 }],
      })
    );
    const report = preflightExpandedModelForAxionik(doc, {
      generation: 'expanded-v1',
      caps: [],
    });
    assert(!report.ok, '11.4 preflight must fail without caps');
    assert(
      report.missingCaps.includes('hd-spectral') &&
        report.missingCaps.includes('fx-v2'),
      '11.4 missingCaps must list hd-spectral and fx-v2'
    );
    assert(
      report.errors.some((e) => e.startsWith('missing-caps')),
      '11.4 errors must carry the missing-caps block'
    );
    console.log('  [OK] 11.4 preflight blocks on missing caps');
  }

  // 11.5 Motor antiguo: engine-too-old + generación desconocida fallan cerrado.
  {
    const doc = buildAxionikExpandedModel(makeBaseInput());
    const old = preflightExpandedModelForAxionik(doc, {
      generation: 'classic',
      caps: [],
    });
    assert(!old.ok, '11.5 classic engine must fail an expanded-v1 doc');
    assert(
      old.errors.some((e) => e.startsWith('engine-too-old')),
      '11.5 must report engine-too-old'
    );
    const unknown = preflightExpandedModelForAxionik(doc, {
      generation: 'expanded-v9',
      caps: [],
    });
    assert(
      !unknown.ok &&
        unknown.errors.some((e) => e.startsWith('unknown-engine')),
      '11.5 unknown engine generation must fail closed'
    );
    const garbage = preflightExpandedModelForAxionik('{no-json', FULL_CAPS_ENGINE);
    assert(
      !garbage.ok && garbage.errors.some((e) => e.startsWith('invalid-json')),
      '11.5 invalid JSON must fail with invalid-json'
    );
    const notModel = preflightExpandedModelForAxionik(
      '{"schemaVersion":"1.0.0"}',
      FULL_CAPS_ENGINE
    );
    assert(
      !notModel.ok &&
        notModel.errors.some((e) => e.startsWith('not-expanded-model')),
      '11.5 non-v2 document must fail the guard'
    );
    console.log('  [OK] 11.5 old/unknown engines and corrupt docs fail closed');
  }
}
