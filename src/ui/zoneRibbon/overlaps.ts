// ─────────────────────────────────────────────────────────
// Zone ribbon — solapes clasicos y intersecciones extendidas
// ─────────────────────────────────────────────────────────

import type { ExtendedRegion, WorkingMode, Zone } from '../../core/types';
import {
  analyzeClassicZoneOverlaps,
  analyzeExtendedIntersections,
} from '../../core/extendedAdapter';
import { tApp } from '../../core/i18n';
import { midiToNoteName } from '../../core/dsp/audioSlicer/SlicerTypes';
import { ICONS } from '../icons';

export type ExtendedReport = ReturnType<typeof analyzeExtendedIntersections>;
export type ClassicOverlaps = ReturnType<typeof analyzeClassicZoneOverlaps>;

export interface ClassicOverlapPeer {
  id: string;
  index: number;
  overlapLowKey: number;
  overlapHighKey: number;
}

export interface OverlapVisuals {
  extReport: ExtendedReport | null;
  classicOverlaps: ClassicOverlaps;
  overlaysHtml: string;
  totalIntersections: number;
  headerPill: string;
}

export function buildOverlapVisuals(
  zones: Zone[],
  extendedRegions: ExtendedRegion[],
  workingMode: WorkingMode
): OverlapVisuals {
  const extReport =
    workingMode === 'extended' && extendedRegions.length > 0
      ? analyzeExtendedIntersections(extendedRegions)
      : null;
  const classicOverlaps = analyzeClassicZoneOverlaps(zones);
  const classicOverlapBoxes: Array<{
    lowKey: number;
    highKey: number;
    lowVel: number;
    highVel: number;
    label: string;
  }> = [];
  for (let i = 0; i < zones.length; i++) {
    for (let j = i + 1; j < zones.length; j++) {
      const a = zones[i];
      const b = zones[j];
      const ovLow = Math.max(a.lowKey, b.lowKey);
      const ovHigh = Math.min(a.highKey, b.highKey);
      if (ovLow <= ovHigh) {
        classicOverlapBoxes.push({
          lowKey: ovLow,
          highKey: ovHigh,
          lowVel: 1,
          highVel: 127,
          label: `#${i + 1}+#${j + 1}`,
        });
      }
    }
  }

  const overlaysHtml = extReport
    ? extReport.intersectionBoxes
        .map((box) => {
          const leftPct = (box.lowKey / 128) * 100;
          const widthPct = (Math.max(1, box.highKey - box.lowKey + 1) / 128) * 100;
          const bottomPct = ((box.lowVel - 1) / 127) * 100;
          const heightPct = (Math.max(1, box.highVel - box.lowVel + 1) / 127) * 100;
          const regListStr = box.regionIndices.map((n) => `#${n}`).join(' & ');
          const keyRangeStr = `${midiToNoteName(box.lowKey)} (${box.lowKey})..${midiToNoteName(box.highKey)} (${box.highKey})`;
          return `
            <div
              class="ribbon-intersection-overlay"
              style="left: ${leftPct.toFixed(3)}%; width: ${widthPct.toFixed(3)}%; bottom: ${bottomPct.toFixed(1)}%; height: ${heightPct.toFixed(1)}%;"
              title="Range/Velocity Intersection: Regions ${regListStr} overlap on Keys ${keyRangeStr}, Vel ${box.lowVel}..${box.highVel}"
            >
              <span class="ribbon-intersection-tag">${ICONS.alert} #${box.regionIndices.join('+')}</span>
            </div>
          `;
        })
        .join('')
    : classicOverlapBoxes
        .map((box) => {
          const leftPct = (box.lowKey / 128) * 100;
          const widthPct = (Math.max(1, box.highKey - box.lowKey + 1) / 128) * 100;
          return `
            <div
              class="ribbon-intersection-overlay"
              style="left: ${leftPct.toFixed(3)}%; width: ${widthPct.toFixed(3)}%; bottom: 0%; height: 100%;"
              title="Zone Key Overlap (${box.label}) on Keys ${midiToNoteName(box.lowKey)}..${midiToNoteName(box.highKey)}"
            >
              <span class="ribbon-intersection-tag">${ICONS.alert} ${box.label}</span>
            </div>
          `;
        })
        .join('');

  const totalIntersections = extReport
    ? extReport.totalIntersectingPairs
    : classicOverlapBoxes.length;

  const headerPill =
    totalIntersections > 0
      ? `<span class="ribbon-overlap-pill" title="${tApp('zoneInspector.intersectionTitle', { count: totalIntersections })}">${ICONS.alert} ${tApp(totalIntersections > 1 ? 'zoneInspector.intersectionsBadge' : 'zoneInspector.intersectionBadge', { count: totalIntersections })}</span>`
      : '';

  return { extReport, classicOverlaps, overlaysHtml, totalIntersections, headerPill };
}
