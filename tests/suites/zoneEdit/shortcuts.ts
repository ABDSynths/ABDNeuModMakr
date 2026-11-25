// ─────────────────────────────────────────────────────────
// Suite zoneEdit — atajos Insert/Delete en extended y clásico
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { handleNavigationShortcuts } from '../../../src/app/actions/shortcutNav.ts';
import {
  removableExtendedRegionId,
  removableZoneId,
} from '../../../src/app/actions/zoneEditOps.ts';
import { flush, makeHarness, region, zone } from './harness.ts';

export async function runShortcutCases(): Promise<void> {
  // 1. Fronteras de borrado: selección obligatoria y quedar más de una.
  {
    const ext = makeHarness('extended', [zone('z1')], [region('ext-1'), region('ext-2')]);
    assert.equal(removableExtendedRegionId(ext.ctx), null, '1. Sin región seleccionada no hay borrado');
    ext.inspector.selectedRegionId = 'ext-2';
    assert.equal(removableExtendedRegionId(ext.ctx), 'ext-2', '1. Región seleccionada y >1 → borrable');
    const single = makeHarness('extended', [zone('z1')], [region('ext-1')]);
    single.inspector.selectedRegionId = 'ext-1';
    assert.equal(removableExtendedRegionId(single.ctx), null, '1. La última región no se borra');

    const zones = makeHarness('classic', [zone('z1'), zone('z2', 72)]);
    zones.ctx.selectedZoneId = null;
    assert.equal(removableZoneId(zones.ctx), null, '1. Sin zona seleccionada no hay borrado');
    zones.ctx.selectedZoneId = 'z2';
    assert.equal(removableZoneId(zones.ctx), 'z2', '1. Zona seleccionada y >1 → borrable');
    const oneZone = makeHarness('classic', [zone('z1')]);
    assert.equal(removableZoneId(oneZone.ctx), null, '1. La última zona no se borra');
  }

  // 2. Insert en extended: ancla en la región seleccionada y anuncia sin Root.
  {
    const h = makeHarness('extended', [zone('z1')], [region('ext-1')]);
    h.inspector.selectedRegionId = 'ext-1';
    handleNavigationShortcuts(h.key('Insert'), h.ctx, false);
    await flush();
    assert.deepEqual(h.calls.addRegion, ['ext-1'], '2. Insert ancla en la región seleccionada');
    assert.deepEqual(h.logs, ['Added empty Extended Region [ext-2]: Keys 12..47, Vel 1..100']);
    assert.equal(h.inspector.selectedRegionId, 'ext-2', '2. La región nueva queda seleccionada');
    assert.equal(h.refreshCount(), 1, '2. Un solo refresco');
    assert.equal(h.prevented(), 1, '2. Insert consume el evento');
  }

  // 3. Insert en clásico: parte la zona activa y anuncia su rootKey.
  {
    const h = makeHarness('classic', [zone('z1', 72), zone('z2', 74)]);
    handleNavigationShortcuts(h.key('Insert'), h.ctx, false);
    await flush();
    assert.deepEqual(h.calls.addZone, [72], '3. Insert parte en el rootKey activo');
    assert.deepEqual(h.logs, ['Split zone at MIDI 72']);
    assert.equal(h.ctx.selectedZoneId, 'z3', '3. La zona nueva queda seleccionada');
    assert.equal(h.refreshCount(), 1, '3. Un solo refresco');
  }

  // 4. Delete/Backspace en extended y en clásico, con textos distintos.
  {
    const ext = makeHarness('extended', [zone('z1')], [region('ext-1'), region('ext-2')]);
    ext.inspector.selectedRegionId = 'ext-2';
    handleNavigationShortcuts(ext.key('Delete'), ext.ctx, false);
    await flush();
    assert.deepEqual(ext.calls.removeRegion, ['ext-2']);
    assert.deepEqual(ext.logs, ['Removed selected Extended Region via keyboard shortcut.']);
    assert.equal(ext.inspector.selectedRegionId, null, '4. Sin región seleccionada tras borrar');
    assert.equal(ext.prevented(), 1, '4. Delete consume el evento');

    const cls = makeHarness('classic', [zone('z1'), zone('z2', 72)]);
    cls.ctx.selectedZoneId = 'z2';
    handleNavigationShortcuts(cls.key('Backspace'), cls.ctx, false);
    await flush();
    assert.deepEqual(cls.calls.removeZone, ['z2']);
    assert.deepEqual(cls.logs, ['Removed selected zone via keyboard shortcut.']);
    assert.equal(cls.ctx.selectedZoneId, 'z1', '4. Se selecciona la primera restante');
  }

  // 5. Delete sin nada borrable: ni muta, ni anuncia, ni consume el evento.
  {
    const ext = makeHarness('extended', [zone('z1')], [region('ext-1')]);
    ext.inspector.selectedRegionId = 'ext-1';
    handleNavigationShortcuts(ext.key('Backspace'), ext.ctx, false);
    const cls = makeHarness('classic', [zone('z1')]);
    handleNavigationShortcuts(cls.key('Delete'), cls.ctx, false);
    await flush();
    assert.deepEqual([...ext.logs, ...cls.logs], [], '5. Sin log cuando no hay borrado posible');
    assert.deepEqual(ext.calls.removeRegion, []);
    assert.deepEqual(cls.calls.removeZone, []);
    assert.equal(ext.prevented() + cls.prevented(), 0, '5. El evento no se consume');
    assert.equal(ext.refreshCount() + cls.refreshCount(), 0, '5. Sin refresco');
  }
}
