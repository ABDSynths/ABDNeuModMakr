// Suite zoneEdit — cableado clave contra un CoreService real
import assert from 'node:assert/strict';
import { WebAudioPipeline } from '../../../src/core/WebAudioPipeline.ts';
import type { MenuContext } from '../../../src/app/actions/menuTypes.ts';
import { buildZoneHandlers } from '../../../src/app/actions/navbarZoneHandlers.ts';
import { handleNavigationShortcuts } from '../../../src/app/actions/shortcutNav.ts';
import { flush } from './harness.ts';

type Inspector = { selectedRegionId: string | null; getSelectedRegionId(): string | null; setSelectedRegionId(id: string | null): void; toggleDrawer(): void };

function makeCtx(core: WebAudioPipeline, inspector: Inspector, logs: string[], refreshes: { n: number }, selectedZoneIdRef: { v: string | null }) {
  return {
    core,
    get session() { return core.getSession()!; },
    set session(_v) { /* core owns session */ },
    get selectedZoneId() { return selectedZoneIdRef.v; },
    set selectedZoneId(v) { selectedZoneIdRef.v = v; },
    shell: {
      getInspector: () => inspector,
      getTelemetry: () => ({ addLog: (m: string) => logs.push(m) }),
      getBank: () => ({}),
      getSpectralView: () => ({}),
    },
    refresh: () => { refreshes.n += 1; },
    getActiveZone: () => core.getSession()!.zones.find((z: any) => z.id === selectedZoneIdRef.v) ?? core.getSession()!.zones[0] ?? null,
    handleStartProcess: () => {},
    toggleSpectralPanel: () => {},
  } as unknown as MenuContext;
}

export async function runRealCoreCases(): Promise<void> {
  // Extended: onAddZone + onRemoveZone (navbar)
  {
    const core = new WebAudioPipeline();
    await core.init();
    await core.newSession('real-ext');
    core.updateProcessConfig({ workingMode: 'extended' });
    await core.addExtendedRegion();
    const before = core.getExtendedRegions().length;
    const inspector: Inspector = { selectedRegionId: core.getExtendedRegions()[0].id, getSelectedRegionId() { return this.selectedRegionId; }, setSelectedRegionId(id) { this.selectedRegionId = id; }, toggleDrawer() {} };
    const logs: string[] = [];
    const refreshes = { n: 0 };
    const ref = { v: core.getSession()!.zones[0]?.id ?? null };
    const ctx = makeCtx(core, inspector, logs, refreshes, ref);
    const handlers = buildZoneHandlers(ctx, {} as any);
    await handlers.onAddZone();
    const afterAdd = core.getExtendedRegions().length;
    assert.equal(afterAdd, before + 1, 'real: onAddZone adds a region');
    assert.ok(inspector.selectedRegionId && core.getExtendedRegions().some((r: any) => r.id === inspector.selectedRegionId), 'real: selection adopts new region');
    assert.equal(refreshes.n, 1, 'real: one refresh');
    assert.ok(logs[0].startsWith('Added empty Extended Region ['), 'real: add log');
    await handlers.onRemoveZone();
    assert.equal(core.getExtendedRegions().length, afterAdd - 1, 'real: onRemoveZone removes');
    assert.equal(inspector.selectedRegionId, null, 'real: selection cleared');
    assert.ok(logs[1].startsWith('Removed Extended Region ['), 'real: remove log');
    core.dispose();
  }

  // Classic: onAddZone + onRemoveZone (navbar)
  {
    const core = new WebAudioPipeline();
    await core.init();
    await core.newSession('real-cls');
    const before = core.getSession()!.zones.length;
    const inspector: Inspector = { selectedRegionId: null, getSelectedRegionId() { return null; }, setSelectedRegionId() {}, toggleDrawer() {} };
    const logs: string[] = [];
    const refreshes = { n: 0 };
    const ref = { v: core.getSession()!.zones[0]?.id ?? null };
    const ctx = makeCtx(core, inspector, logs, refreshes, ref);
    const handlers = buildZoneHandlers(ctx, {} as any);
    await handlers.onAddZone();
    const afterAddZones = core.getSession()!.zones;
    assert.equal(afterAddZones.length, before + 1, 'real: onAddZone adds a zone');
    assert.equal(ref.v, afterAddZones[afterAddZones.length - 1].id, 'real: new zone selected');
    assert.equal(refreshes.n, 1, 'real: one refresh');
    assert.ok(logs[0].startsWith('Added zone splitting at MIDI'), 'real: add log');
    await handlers.onRemoveZone();
    assert.equal(core.getSession()!.zones.length, before, 'real: onRemoveZone removes');
    assert.ok(logs[1].startsWith('Removed zone.'), 'real: remove log');
    core.dispose();
  }

  // Extended: Insert/Delete shortcuts
  {
    const core = new WebAudioPipeline();
    await core.init();
    await core.newSession('real-ext2');
    core.updateProcessConfig({ workingMode: 'extended' });
    await core.addExtendedRegion();
    const before = core.getExtendedRegions().length;
    const inspector: Inspector = { selectedRegionId: core.getExtendedRegions()[0].id, getSelectedRegionId() { return this.selectedRegionId; }, setSelectedRegionId(id) { this.selectedRegionId = id; }, toggleDrawer() {} };
    const logs: string[] = [];
    const refreshes = { n: 0 };
    const ref = { v: core.getSession()!.zones[0]?.id ?? null };
    const ctx = makeCtx(core, inspector, logs, refreshes, ref);
    const e = { key: 'Insert', preventDefault: () => {} } as unknown as KeyboardEvent;
    handleNavigationShortcuts(e, ctx, false);
    await flush();
    assert.equal(core.getExtendedRegions().length, before + 1, 'real: Insert adds region');
    assert.ok(logs[0].startsWith('Added empty Extended Region ['), 'real: Insert log');
    assert.equal(refreshes.n, 1, 'real: Insert refresh');

    const delEvent = { key: 'Delete', preventDefault: () => {} } as unknown as KeyboardEvent;
    inspector.selectedRegionId = core.getExtendedRegions()[1].id;
    const beforeDel = core.getExtendedRegions().length;
    handleNavigationShortcuts(delEvent, ctx, false);
    await flush();
    assert.equal(core.getExtendedRegions().length, beforeDel - 1, 'real: Delete removes region');
    assert.ok(logs[1].startsWith('Removed selected Extended Region'), 'real: Delete log');
    core.dispose();
  }

  console.log('  [OK] real CoreService: extended/classic add+remove wiring matches harness contract');
}