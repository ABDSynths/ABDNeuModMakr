// ─────────────────────────────────────────────────────────
// Zone ribbon — tipos publicos y contrato del host de vista
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion, WorkingMode, Zone } from '../../core/types';

export type WaveMode = 'original' | 'resynthesis';

export interface ZoneRibbonWaveforms {
  lowOriginal: number[];
  highOriginal: number[] | null;
  processed: number[] | null;
  hasProcessed: boolean;
}

export interface ZoneRibbonHandlers {
  onSelectZone: (zoneId: string) => void;
  onSplitZone: (zoneId: string, splitKey: number) => void;
  onUpdateZone?: (zoneId: string, changes: Partial<Zone>) => void;
  onDropSample?: (zoneId: string, slot: 'low' | 'high', file: File) => void;
  getWaveforms?: (zoneId: string) => ZoneRibbonWaveforms;
  onWaveModeChange?: (mode: WaveMode) => void;
}

/** Lo que los modulos de vista y cableado necesitan del shell. */
export interface RibbonHost {
  readonly container: HTMLElement;
  readonly handlers: ZoneRibbonHandlers;
  readonly zones: Zone[];
  readonly extendedRegions: ExtendedRegion[];
  readonly workingMode: WorkingMode;
  readonly activeZoneId: string | null;
  readonly waveMode: WaveMode;
  setWaveMode(mode: WaveMode): void;
  selectZone(zoneId: string): void;
  setActiveZone(zoneId: string): void;
  updateZone(zoneId: string, changes: Partial<Zone>): void;
}
