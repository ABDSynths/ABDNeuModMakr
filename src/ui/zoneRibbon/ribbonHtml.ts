// ─────────────────────────────────────────────────────────
// Zone ribbon — markup de la tarjeta (cabecera, pista y regla)
// ─────────────────────────────────────────────────────────

import type { WorkingMode, Zone } from '../../core/types';
import { tApp } from '../../core/i18n';
import type { ClassicOverlaps, ExtendedReport } from './overlaps.ts';
import { renderRulerMarkers } from './ruler.ts';
import type { WaveMode, ZoneRibbonHandlers } from './types.ts';
import { renderZoneBlock } from './zoneBlock.ts';

export interface RibbonShellInput {
  zones: Zone[];
  workingMode: WorkingMode;
  waveMode: WaveMode;
  anyHasProcessed: boolean;
  activeZoneId: string | null;
  handlers: Pick<ZoneRibbonHandlers, 'getWaveforms'>;
  extReport: ExtendedReport | null;
  classicOverlaps: ClassicOverlaps;
  overlaysHtml: string;
  headerPill: string;
}

export function renderRibbonShell(input: RibbonShellInput): string {
  const { zones, workingMode, waveMode, anyHasProcessed, activeZoneId, handlers } = input;
  const { extReport, classicOverlaps, overlaysHtml, headerPill } = input;
  return `
    <div class="zone-ribbon-card" data-ai-target="workspace-zone-ribbon">
      <div class="ribbon-header">
        <div class="ribbon-title">
          <span class="ribbon-caption">${tApp('zoneRibbon.headerTitle')}</span>
          ${headerPill}
        </div>
        <div class="ribbon-header-right">
          <span class="ribbon-hint">${workingMode === 'extended' ? tApp('zoneRibbon.headerHintExtended') : tApp('zoneRibbon.headerHintClassic')}</span>
          <div class="ribbon-wave-toggle" role="group" aria-label="Zone Waveform Display">
            <span class="ribbon-wave-label">${tApp('zoneRibbon.waveLabel')}</span>
            <button type="button" class="btn-ribbon-wave ${waveMode === 'original' ? 'is-active' : ''}" data-wave-mode="original" title="${tApp('zoneRibbon.waveOrigTitle')}">
              ${tApp('zoneRibbon.waveOrig')}
            </button>
            <button type="button" class="btn-ribbon-wave ${waveMode === 'resynthesis' ? 'is-active' : ''}" data-wave-mode="resynthesis" ${!anyHasProcessed ? `disabled title="${tApp('zoneRibbon.waveProcTitle')}"` : `title="${tApp('zoneRibbon.waveProcTitle')}"`}>
              ${tApp('zoneRibbon.waveProc')}
            </button>
          </div>
        </div>
      </div>

      <div class="ribbon-map-row">
        <div class="ribbon-vel-axis" title="MIDI Velocity Range (1..127)">
          <span>127</span>
          <span>64</span>
          <span>1</span>
        </div>
        <div class="ribbon-strip-track" id="ribbon-track">
          ${zones
            .map((zone, idx) =>
              renderZoneBlock({
                zone,
                index: idx,
                zoneCount: zones.length,
                activeZoneId,
                waveMode,
                handlers,
                extReport,
                classicOverlaps: classicOverlaps[zone.id]?.overlappingZones ?? [],
              })
            )
            .join('')}
          ${overlaysHtml}
        </div>
      </div>

      <div class="ribbon-octave-ruler">
        ${renderRulerMarkers()}
      </div>
    </div>
  `;
}
