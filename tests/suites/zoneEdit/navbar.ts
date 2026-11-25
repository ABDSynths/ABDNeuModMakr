// ─────────────────────────────────────────────────────────
// Suite zoneEdit — onAddZone/onRemoveZone y contratos de retorno
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import type { MenuActionOps } from '../../../src/app/actions/menuTypes.ts';
import { buildZoneHandlers } from '../../../src/app/actions/navbarZoneHandlers.ts';
import {
  addEmptyExtendedRegion,
  addZoneSplittingAt,
  removeExtendedRegion,
  removeSelectedZone,
} from '../../../src/app/actions/zoneEditOps.ts';
import { makeHarness, region, zone } from './harness.ts';

export async function runNavbarCases(): Promise<void> {
  // 6. onAddZone/onRemoveZone en extended: texto con Root y corchetes.
  {
    const h = makeHarness('extended', [zone('z1')], [region('ext-1'), region('ext-2')]);
    h.inspector.selectedRegionId = 'ext-1';
    const handlers = buildZoneHandlers(h.ctx, {} as MenuActionOps);
    await handlers.onAddZone();
    assert.deepEqual(h.calls.addRegion, ['ext-1']);
    assert.deepEqual(h.logs, ['Added empty Extended Region [ext-3]: Keys 12..47 (Root 30), Vel 1..100']);
    await handlers.onRemoveZone();
    assert.deepEqual(h.calls.removeRegion, ['ext-3']);
    assert.deepEqual(h.logs.slice(1), ['Removed Extended Region [ext-3].']);
    assert.equal(h.inspector.selectedRegionId, null);
  }

  // 7. onAddZone/onRemoveZone en clásico, incluido el rootKey por defecto 60.
  {
    const h = makeHarness('classic', [zone('z1', 65), zone('z2', 70)]);
    h.ctx.selectedZoneId = 'z2';
    const handlers = buildZoneHandlers(h.ctx, {} as MenuActionOps);
    await handlers.onAddZone();
    assert.deepEqual(h.calls.addZone, [70]);
    assert.deepEqual(h.logs, ['Added zone splitting at MIDI 70']);
    await handlers.onRemoveZone();
    assert.deepEqual(h.calls.removeZone, ['z3']);
    assert.deepEqual(h.logs.slice(1), ['Removed zone. Contiguous boundaries preserved.']);
    assert.equal(h.ctx.selectedZoneId, 'z1');

    const empty = makeHarness('classic', []);
    await buildZoneHandlers(empty.ctx, {} as MenuActionOps).onAddZone();
    assert.deepEqual(empty.calls.addZone, [60], '7. Sin zona activa se parte en MIDI 60');
    assert.deepEqual(empty.logs, ['Added zone splitting at MIDI 60']);
  }

  // 8. Contratos de retorno de zoneEditOps (una sola secuencia por llamada).
  {
    const h = makeHarness('classic', [zone('z1'), zone('z2', 72)]);
    const added = await addZoneSplittingAt(h.ctx, 72, (rootKey) => `split ${rootKey}`);
    assert.equal(added.id, 'z3');
    assert.equal(h.ctx.selectedZoneId, 'z3');
    assert.deepEqual(h.logs, ['split 72']);
    assert.equal(await removeSelectedZone(h.ctx, () => 'removed'), true, '8. Borra la seleccionada');
    assert.deepEqual(h.logs.slice(1), ['removed']);

    const one = makeHarness('classic', [zone('z1')]);
    assert.equal(await removeSelectedZone(one.ctx, () => 'never'), false);
    assert.deepEqual(one.logs, []);

    const ext = makeHarness('extended', [zone('z1')], [region('ext-1'), region('ext-2')]);
    const created = await addEmptyExtendedRegion(ext.ctx, (reg) => `add ${reg.id}`);
    assert.equal(created.id, 'ext-3');
    await removeExtendedRegion(ext.ctx, created.id, (id) => `del ${id}`);
    assert.deepEqual(ext.logs, ['add ext-3', 'del ext-3']);
    assert.equal(ext.inspector.selectedRegionId, null);
  }
}
