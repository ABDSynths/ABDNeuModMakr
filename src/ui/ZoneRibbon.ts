// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Ribbon (128 MIDI Keys Partition View)
// Visualizes continuous zones across notes 0..127
//
// Orquestador: el markup, el cableado y los solapes viven en ./zoneRibbon/.
// MIDI note name helpers are now sourced from SlicerTypes.ts, which wraps
// the shared canonical `midiNoteToStandardName`
// (@abdsynths/shared/dsp/take/autoSamplerDsp.ts) with the local Hartmann
// display convention (MIDI 60 -> "C3") and the padded numeric form used by
// the zone inspector and slicer UI.
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion, WorkingMode, Zone } from '../core/types';
import type { RowAuditionSpan } from '../core/noteMapping';
import { onAppLocaleChange } from '../core/i18n';
import { applyAuditionOverlay } from './zoneRibbon/audition.ts';
import { bindRibbonEvents } from './zoneRibbon/events.ts';
import { buildOverlapVisuals } from './zoneRibbon/overlaps.ts';
import { renderRibbonShell } from './zoneRibbon/ribbonHtml.ts';
import type {
  RibbonHost,
  WaveMode,
  ZoneRibbonHandlers,
} from './zoneRibbon/types.ts';

export type { ZoneRibbonHandlers, ZoneRibbonWaveforms } from './zoneRibbon/types.ts';
export {
  detuneToString,
  panToString,
  volumeToLongString,
  volumeToString,
} from './zoneRibbon/format.ts';
export { midiNoteToString, midiToNoteName } from '../core/dsp/audioSlicer/SlicerTypes';

export class ZoneRibbon {
  private container: HTMLElement;
  private handlers: ZoneRibbonHandlers;
  private activeZoneId: string | null = null;
  private currentZones: Zone[] = [];
  private extendedRegions: ExtendedRegion[] = [];
  private workingMode: WorkingMode = 'classic';
  private waveMode: WaveMode = 'original';
  private auditionSpan: RowAuditionSpan | null = null;

  constructor(container: HTMLElement, handlers: ZoneRibbonHandlers) {
    this.container = container;
    this.handlers = handlers;
    onAppLocaleChange(() => {
      if (this.currentZones.length > 0) {
        this.render();
      }
    });
  }

  public setZones(
    zones: Zone[],
    activeId: string | null,
    extendedRegions?: ExtendedRegion[],
    workingMode?: WorkingMode
  ): void {
    this.currentZones = zones;
    this.activeZoneId = activeId ?? (zones[0]?.id || null);
    if (extendedRegions !== undefined) {
      this.extendedRegions = extendedRegions;
    }
    if (workingMode !== undefined) {
      this.workingMode = workingMode;
    }
    this.render();
  }

  public setActiveZone(zoneId: string): void {
    this.activeZoneId = zoneId;
    const items = this.container.querySelectorAll('.ribbon-zone-block');
    items.forEach((el) => {
      const elId = el.getAttribute('data-zone-id');
      el.classList.toggle('is-selected', elId === zoneId);
    });
  }

  /**
   * Shows the key × velocity rectangle of the row being auditioned from the table
   * (classic zone velocity layer or extended region). `null` clears it.
   */
  public setAuditionSpan(span: RowAuditionSpan | null): void {
    this.auditionSpan = span ? { ...span } : null;
    this.applyAuditionSpan();
  }

  private applyAuditionSpan(): void {
    applyAuditionOverlay(this.container, this.auditionSpan);
  }

  /** Vista y acciones que el cableado necesita; los getters leen el estado vivo. */
  private host(): RibbonHost {
    const self = this;
    return {
      container: this.container,
      handlers: this.handlers,
      get zones() {
        return self.currentZones;
      },
      get extendedRegions() {
        return self.extendedRegions;
      },
      get workingMode() {
        return self.workingMode;
      },
      get activeZoneId() {
        return self.activeZoneId;
      },
      get waveMode() {
        return self.waveMode;
      },
      setWaveMode: (mode) => {
        self.waveMode = mode;
        self.handlers.onWaveModeChange?.(mode);
        self.render();
      },
      selectZone: (zoneId) => {
        self.handlers.onSelectZone(zoneId);
        self.setActiveZone(zoneId);
      },
      setActiveZone: (zoneId) => self.setActiveZone(zoneId),
      updateZone: (zoneId, changes) => self.handlers.onUpdateZone?.(zoneId, changes),
    };
  }

  private render(): void {
    const zones = this.currentZones;
    const anyHasProcessed = zones.some(
      (z) => this.handlers.getWaveforms?.(z.id)?.hasProcessed ?? false
    );
    if (!anyHasProcessed && this.waveMode === 'resynthesis') {
      this.waveMode = 'original';
    }

    const visuals = buildOverlapVisuals(zones, this.extendedRegions, this.workingMode);
    this.container.innerHTML = renderRibbonShell({
      zones,
      workingMode: this.workingMode,
      waveMode: this.waveMode,
      anyHasProcessed,
      activeZoneId: this.activeZoneId,
      handlers: this.handlers,
      extReport: visuals.extReport,
      classicOverlaps: visuals.classicOverlaps,
      overlaysHtml: visuals.overlaysHtml,
      headerPill: visuals.headerPill,
    });

    const trackEl = this.container.querySelector<HTMLElement>('#ribbon-track');
    this.applyAuditionSpan();
    bindRibbonEvents(this.host(), trackEl);
  }
}
