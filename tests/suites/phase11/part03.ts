// ── Phase 11 suite / part03 — 11.6 adaptaciones explícitas y 11.7 cápsula ──

import {
  isAxionikExpandedModel,
  type AxionikExpandedModel,
} from '@abdsynths/shared/contracts/axionikExpandedModel.ts';
import {
  buildAxionikExpandedModel,
  EXPANDED_MODEL_V2_CAPSULE_PATH,
  preflightExpandedModelForAxionik,
} from '../../../src/core/expandedModelWriter.ts';
import { buildTimeCapsuleEntries, extractTimeCapsuleFromFiles } from '../../../src/core/timeCapsule.ts';
import { assert, makeBaseInput, makeProcessConfig } from './kit.ts';

export async function runPart03(): Promise<void> {
  // 11.6 Adaptaciones explícitas (resynator + filtro desconocidos).
  {
    const doc = buildAxionikExpandedModel(
      makeBaseInput({
        resynators: [
          { id: 'R1', version: 2, model: 'weird-resonator-3000', params: {} },
        ],
        expandedFilters: [
          { id: 'fx1', type: 'quantum-ladder', cutoffHz: 2000, resonance: 0.2 },
        ],
      })
    );
    const report = preflightExpandedModelForAxionik(doc, {
      generation: 'expanded-v1',
      caps: ['filter-v2'],
    });
    assert(report.ok, `11.6 unknown types must adapt, not block (${report.errors})`);
    assert(
      report.adaptations.some((a) => a.includes("resynator 'R1'")),
      '11.6 must schedule the unknown resynator skip'
    );
    assert(
      report.adaptations.some((a) => a.includes("filter 'fx1'")),
      '11.6 must schedule the unknown filter bypass'
    );
    const truncated = preflightExpandedModelForAxionik(doc, {
      generation: 'expanded-v1',
      caps: ['filter-v2'],
      maxPartials: 32,
    });
    assert(
      truncated.ok &&
        truncated.adaptations.some((a) => a.includes('truncate spectrum')),
      '11.6 HD beyond engine max must adapt via explicit truncation'
    );
    console.log('  [OK] 11.6 degradable mismatches become explicit adaptations');
  }

  // 11.7 Integración en cápsula: capa 05 con y sin v2.
  {
    const doc: AxionikExpandedModel = buildAxionikExpandedModel(makeBaseInput());
    const base = {
      slot: 3,
      modelName: 'TESTMODEL11',
      processConfig: makeProcessConfig(),
      zones: [],
      acousticLines: ['; test'],
      manifestExtra: {},
    };
    const withV2 = buildTimeCapsuleEntries({ ...base, expandedModelV2: doc });
    const v2entry = withV2.entries.find((e) => e.path === EXPANDED_MODEL_V2_CAPSULE_PATH);
    assert(v2entry !== undefined, '11.7 capsule must carry axionik-expanded.json');
    assert(
      isAxionikExpandedModel(JSON.parse(String(v2entry?.data))),
      '11.7 stored v2 JSON must pass the guard'
    );
    const extracted = await extractTimeCapsuleFromFiles(
      withV2.entries.map((e) => ({
        name: e.path,
        data: typeof e.data === 'string' ? new TextEncoder().encode(e.data) : e.data,
      }))
    );
    assert(
      extracted.expandedModelV2Json !== null &&
        isAxionikExpandedModel(JSON.parse(extracted.expandedModelV2Json)),
      '11.7 extractor must round-trip the v2 document'
    );
    const withoutV2 = buildTimeCapsuleEntries(base);
    assert(
      !withoutV2.entries.some((e) => e.path === EXPANDED_MODEL_V2_CAPSULE_PATH),
      '11.7 capsule without v2 must stay byte-identical (no v2 entry)'
    );
    console.log('  [OK] 11.7 capsule carries and round-trips the v2 document');
  }
}
