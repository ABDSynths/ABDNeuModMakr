// ─────────────────────────────────────────────────────────
// Suite zoneEdit — dobles del core/shell y ayudas compartidas
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion, Session, Zone } from '../../../src/core/types.ts';
import type { MenuContext } from '../../../src/app/actions/menuTypes.ts';

export type Mode = 'classic' | 'extended';

export const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const zone = (id: string, rootKey = 60): Zone =>
  ({ id, rootKey, lowKey: 0, highKey: 127 }) as unknown as Zone;

const region = (id: string): ExtendedRegion =>
  ({ id, lowKey: 12, highKey: 47, rootKey: 30, lowVel: 1, highVel: 100 }) as unknown as ExtendedRegion;

/** Registra llamadas al core, logs y refrescos: cada ruta debe tocar cada cosa una vez. */
export function makeHarness(mode: Mode, initialZones: Zone[], initialRegions: ExtendedRegion[] = []) {
  const logs: string[] = [];
  const calls = {
    addRegion: [] as Array<string | undefined>,
    removeRegion: [] as string[],
    addZone: [] as number[],
    removeZone: [] as string[],
  };
  const session = {
    id: 's1',
    name: 'Session',
    zones: [...initialZones],
    extendedRegions: [...initialRegions],
    processConfig: { workingMode: mode },
  } as unknown as Session;
  const inspector = {
    selectedRegionId: null as string | null,
    getSelectedRegionId(): string | null {
      return this.selectedRegionId;
    },
    setSelectedRegionId(id: string | null): void {
      this.selectedRegionId = id;
    },
  };
  const firstZoneId: string | null = session.zones[0]?.id ?? null;
  let refreshes = 0;
  let prevented = 0;

  const raw = {
    core: {
      getSession: () => session,
      getExtendedRegions: () => session.extendedRegions ?? [],
      addExtendedRegion: async (_partial?: Partial<ExtendedRegion>, anchorId?: string) => {
        calls.addRegion.push(anchorId);
        const added = region(`ext-${(session.extendedRegions?.length ?? 0) + 1}`);
        session.extendedRegions = [...(session.extendedRegions ?? []), added];
        return added;
      },
      removeExtendedRegion: async (id: string) => {
        calls.removeRegion.push(id);
        session.extendedRegions = (session.extendedRegions ?? []).filter((r) => r.id !== id);
      },
      addZone: async (rootKey: number) => {
        calls.addZone.push(rootKey);
        const added = zone(`z${session.zones.length + 1}`, rootKey);
        session.zones = [...session.zones, added];
        return added;
      },
      removeZone: async (id: string) => {
        calls.removeZone.push(id);
        session.zones = session.zones.filter((z) => z.id !== id);
      },
    },
    shell: {
      getInspector: () => inspector,
      getTelemetry: () => ({ addLog: (message: string) => logs.push(message) }),
    },
    session,
    selectedZoneId: firstZoneId,
    refresh: () => {
      refreshes += 1;
    },
    getActiveZone: (): Zone | null =>
      session.zones.find((z) => z.id === raw.selectedZoneId) ?? session.zones[0] ?? null,
  };

  return {
    ctx: raw as unknown as MenuContext,
    logs,
    calls,
    inspector,
    refreshCount: () => refreshes,
    key: (key: string): KeyboardEvent =>
      ({ key, preventDefault: () => { prevented += 1; } }) as unknown as KeyboardEvent,
    prevented: () => prevented,
  };
}

export { zone, region };
