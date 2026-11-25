// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Inspector Classic Mode Table Rows Template
// ─────────────────────────────────────────────────────────

import { analyzeClassicZoneOverlaps } from '../../../core/extendedAdapter.ts';
import { analyzeDrumCollisions, formatGmDrumLabel } from '../../../core/gmDrumMap.ts';
import type { Zone } from '../../../core/types.ts';
import { escAttr, escHtml } from '../../escape.ts';
import { ICONS } from '../../icons.ts';
import {
  detuneToString,
  midiNoteToString,
  panToString,
  volumeToLongString,
} from '../../ZoneRibbon.ts';
import { basenameOf } from './tableHelpers.ts';
import type { ZoneTableTemplateOptions } from './types.ts';

export function renderZoneTableRows(
  zones: Zone[],
  activeId: string,
  opts: ZoneTableTemplateOptions
): string {
  const overlaps = analyzeClassicZoneOverlaps(zones);
  const isDrumMode = opts.keyMappingMode === 'drum';
  const drumCollisionReport = isDrumMode
    ? analyzeDrumCollisions(
        zones.map((z) => ({
          id: z.id,
          lowKey: z.lowKey,
          highKey: z.highKey,
          rootKey: z.rootKey,
          lowVel: 1,
          highVel: 127,
        }))
      )
    : null;

  return zones
    .map((zone, idx) => {
      const isSelected = zone.id === activeId;
      const lowKeyStr = midiNoteToString(zone.lowKey);
      const rootKeyStr = isDrumMode
        ? formatGmDrumLabel(zone.rootKey)
        : midiNoteToString(zone.rootKey);
      const highKeyStr = midiNoteToString(zone.highKey);
      const lowVelName = basenameOf(zone.sampleLow);
      const highVelName = basenameOf(zone.sampleHigh);
      const hasHigh = Boolean(highVelName);
      const zoneSplit = Math.max(2, Math.min(127, zone.velSplit ?? 64));
      const detuneStr = detuneToString(zone.detune);
      const volumeStr = volumeToLongString(zone.volume);
      const panStr = panToString(zone.pan);

      const peerOverlaps = overlaps[zone.id]?.overlappingZones ?? [];
      const hasOverlap = peerOverlaps.length > 0;
      const overlapTip = hasOverlap
        ? `Key range overlaps with Zone(s) ${peerOverlaps.map((p) => `#${p.index}`).join(', ')}`
        : '';

      const drumColl = drumCollisionReport?.collisionMap[zone.id];
      const hasDrumCollision = Boolean(drumColl);
      const drumCollisionTip = drumColl
        ? `GM Drum Collision: Drum piece ${drumColl.drumLabel} is also assigned to Zone(s) ${drumColl.peerIndices.map((i) => `#${i}`).join(', ')}!`
        : '';

      const lowVelHtml = lowVelName
        ? `<span class="cell-vel-tag">1–${hasHigh ? zoneSplit - 1 : 127}</span> <span class="cell-sample-name">${escHtml(lowVelName)}</span>`
        : `<span class="cell-empty-dash">—</span>`;
      const highVelHtml = highVelName
        ? `<span class="cell-vel-tag">${zoneSplit}–127</span> <span class="cell-sample-name">${escHtml(highVelName)}</span>`
        : `<span class="cell-empty-dash">—</span>`;

      const isCurrentPlaying = opts.playingRowId === zone.id;

      return `
          <tr class="zone-table-row ${isSelected ? 'is-selected' : ''} ${hasOverlap ? 'has-region-intersection' : ''} ${hasDrumCollision ? 'has-drum-collision' : ''}" data-zone-id="${zone.id}" tabindex="0" aria-selected="${isSelected ? 'true' : 'false'}" title="Zone #${idx + 1} (${lowKeyStr}..${highKeyStr}) · [↑/↓: navegar filas · Espacio: audicionar · Enter: editar metadatos]">
            <td class="col-zone" title="${drumCollisionTip || overlapTip}">${hasDrumCollision ? `<span class="cell-collision-icon" title="${escAttr(drumCollisionTip)}">${ICONS.alert}</span>` : hasOverlap ? `<span class="cell-overlap-icon">${ICONS.alert}</span>` : ''}${idx + 1}</td>
            <td class="col-key ${hasOverlap ? 'is-overlap-cell' : ''}" title="${overlapTip}">${lowKeyStr}</td>
            <td class="col-key is-root ${isDrumMode ? 'is-drum-piece' : ''} ${hasDrumCollision ? 'is-collision-cell' : ''}" title="${drumCollisionTip || (isDrumMode ? escAttr(rootKeyStr) : '')}">${hasDrumCollision ? `<span class="cell-collision-icon" title="${escAttr(drumCollisionTip)}">${ICONS.alert}</span>` : ''}<span class="drum-piece-text">${escHtml(rootKeyStr)}</span></td>
            <td class="col-key ${hasOverlap ? 'is-overlap-cell' : ''}" title="${overlapTip}">${highKeyStr}</td>
            <td class="col-sample ${lowVelName ? 'has-sample' : 'is-empty'}" data-vel-layer="low" title="${zone.sampleLow ? escAttr(`Vel 1..${hasHigh ? zoneSplit - 1 : 127}: ${zone.sampleLow}`) : 'No Low Vel sample'}">${lowVelHtml}</td>
            <td class="col-sample ${highVelName ? 'has-sample' : 'is-empty'}" data-vel-layer="high" title="${zone.sampleHigh ? escAttr(`Vel ${zoneSplit}..127: ${zone.sampleHigh}`) : 'No High Vel sample (Low Vel covers 1..127)'}">${highVelHtml}</td>
            <td class="col-num">${detuneStr}</td>
            <td class="col-num">${volumeStr}</td>
            <td class="col-num">${panStr}</td>
            <td class="col-edit">
              <button type="button" class="btn-row-play ${isCurrentPlaying ? 'is-playing' : ''}" data-play-zone-id="${zone.id}" data-play-row-id="${zone.id}" title="${isCurrentPlaying ? 'Stop auditioning' : `Audition Zone #${idx + 1} (Loop, Volume, Pan, Detune)`}">
                ${isCurrentPlaying ? ICONS.stop : ICONS.play}
              </button>
              <button type="button" class="btn-row-edit" data-edit-zone-id="${zone.id}" title="Edit Zone #${idx + 1} Metadata (Keys, Samples, Detune, Volume, Pan)">
                ${ICONS.settings}
              </button>
            </td>
          </tr>
        `;
    })
    .join('');
}
