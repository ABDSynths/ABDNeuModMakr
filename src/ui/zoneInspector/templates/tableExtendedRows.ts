// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Inspector Extended Mode Table Rows Template
// ─────────────────────────────────────────────────────────

import { analyzeExtendedIntersections } from '../../../core/extendedAdapter.ts';
import { analyzeDrumCollisions, formatGmDrumLabel } from '../../../core/gmDrumMap.ts';
import type { ExtendedRegion, Zone } from '../../../core/types.ts';
import { escAttr, escHtml } from '../../escape.ts';
import { ICONS } from '../../icons.ts';
import {
  detuneToString,
  midiNoteToString,
  midiToNoteName,
  panToString,
  volumeToLongString,
} from '../../ZoneRibbon.ts';
import {
  basenameOf,
  findZoneIdForRegion,
  formatRegionModeBadge,
} from './tableHelpers.ts';
import type { ZoneTableTemplateOptions } from './types.ts';

export function renderExtendedRegionTableRows(
  regions: ExtendedRegion[],
  activeRegionId: string,
  zones: Zone[],
  currentZone: Zone | null,
  opts: ZoneTableTemplateOptions
): string {
  const extReport = analyzeExtendedIntersections(regions);
  const isDrumMode = opts.keyMappingMode === 'drum';
  const drumCollisionReport = isDrumMode
    ? analyzeDrumCollisions(
        regions.map((r) => ({
          id: r.id,
          lowKey: r.lowKey,
          highKey: r.highKey,
          rootKey: r.rootKey,
          lowVel: r.lowVel,
          highVel: r.highVel,
        }))
      )
    : null;

  return regions
    .map((reg, idx) => {
      const isSelected = reg.id === activeRegionId;
      const lowKeyStr = midiNoteToString(reg.lowKey);
      const rootKeyStr = isDrumMode
        ? formatGmDrumLabel(reg.rootKey)
        : midiNoteToString(reg.rootKey);
      const highKeyStr = midiNoteToString(reg.highKey);
      const sampleName = basenameOf(reg.sampleName);
      const modeBadge = formatRegionModeBadge(reg);
      const detuneStr = detuneToString(reg.detune);
      const volumeStr = volumeToLongString(reg.volume);
      const panStr = panToString(reg.pan);
      const mappedZoneId = findZoneIdForRegion(zones, currentZone, reg);

      const ovInfo = extReport.byRegionId[reg.id];
      const fullPeers = ovInfo?.fullIntersections ?? [];
      const keyOnlyPeers = ovInfo?.keyOnlyOverlaps ?? [];
      const hasFullIntersect = fullPeers.length > 0;
      const hasKeySplitOverlap = !hasFullIntersect && keyOnlyPeers.length > 0;
      const hasException = Boolean(reg.hasPlaybackOverride || reg.hasArticulationOverride);

      const drumColl = drumCollisionReport?.collisionMap[reg.id];
      const hasDrumCollision = Boolean(drumColl);
      const drumCollisionTip = drumColl
        ? `GM Drum Collision: Drum piece ${drumColl.drumLabel} also mapped in Region(s) ${drumColl.peerIndices.map((i) => `#${i}`).join(', ')} with overlapping velocity!`
        : '';

      const fullIntersectTip = hasFullIntersect
        ? `Key & Velocity Intersection with ${fullPeers
            .map(
              (p) =>
                `Region #${p.index} (Keys ${midiToNoteName(p.overlapLowKey)}..${midiToNoteName(p.overlapHighKey)}, Vel ${p.overlapLowVel}..${p.overlapHighVel})`
            )
            .join('; ')}`
        : '';
      const keySplitTip = hasKeySplitOverlap
        ? `Shared Key Range (Velocity Layer Split) with ${keyOnlyPeers
            .map((p) => `Region #${p.index} (Vel ${p.lowVel}..${p.highVel})`)
            .join('; ')}`
        : '';
      const keyCellClass = hasFullIntersect
        ? 'is-overlap-cell'
        : hasKeySplitOverlap
          ? 'is-key-layer-cell'
          : '';
      const velCellClass = hasFullIntersect ? 'is-overlap-cell' : '';

      const sampleHtml = sampleName
        ? `<span class="cell-sample-name">${escHtml(sampleName)}</span>`
        : `<span class="cell-empty-dash">—</span>`;

      const ovrBadgeHtml = hasException
        ? `<span class="cell-ovr-badge" title="Custom Exception active in Region #${idx + 1} (overrides Model Common settings)">OVR</span>`
        : '';

      const isCurrentPlaying = opts.playingRowId === reg.id;

      return `
          <tr class="zone-table-row ${isSelected ? 'is-selected' : ''} ${hasFullIntersect ? 'has-region-intersection' : ''} ${hasDrumCollision ? 'has-drum-collision' : ''}" data-region-id="${reg.id}" data-zone-id="${mappedZoneId}" tabindex="0" aria-selected="${isSelected ? 'true' : 'false'}" title="Region #${idx + 1} (${lowKeyStr}..${highKeyStr}, Vel ${reg.lowVel}..${reg.highVel}) · [↑/↓: navegar filas · Espacio: audicionar · Enter: editar metadatos]">
            <td class="col-zone" title="${drumCollisionTip || fullIntersectTip || keySplitTip || `Region #${idx + 1}`}">${hasDrumCollision ? `<span class="cell-collision-icon" title="${escAttr(drumCollisionTip)}">${ICONS.alert}</span>` : hasFullIntersect ? `<span class="cell-overlap-icon" title="${fullIntersectTip}">${ICONS.alert}</span>` : hasKeySplitOverlap ? `<span class="cell-layer-icon" title="${keySplitTip}">${ICONS.layers}</span>` : ''}${idx + 1}</td>
            <td class="col-key ${keyCellClass}" title="${fullIntersectTip || keySplitTip}">${lowKeyStr}</td>
            <td class="col-key is-root ${isDrumMode ? 'is-drum-piece' : ''} ${hasDrumCollision ? 'is-collision-cell' : ''}" title="${drumCollisionTip || (isDrumMode ? escAttr(rootKeyStr) : '')}">${hasDrumCollision ? `<span class="cell-collision-icon" title="${escAttr(drumCollisionTip)}">${ICONS.alert}</span>` : ''}<span class="drum-piece-text">${escHtml(rootKeyStr)}</span></td>
            <td class="col-key ${keyCellClass}" title="${fullIntersectTip || keySplitTip}">${highKeyStr}</td>
            <td class="col-vel ${velCellClass}" title="${fullIntersectTip || `Start Velocity (1..127)`}"><span class="cell-vel-tag ${hasFullIntersect ? 'is-overlap-tag' : ''}">${reg.lowVel}</span></td>
            <td class="col-vel ${velCellClass}" title="${fullIntersectTip || `End Velocity (1..127)`}"><span class="cell-vel-tag ${hasFullIntersect ? 'is-overlap-tag' : ''}">${reg.highVel}</span></td>
            <td class="col-sample ${sampleName ? 'has-sample' : 'is-empty'}" title="${reg.sampleName ? escAttr(`${reg.sampleName} (Keys ${lowKeyStr}..${highKeyStr}, Vel ${reg.lowVel}..${reg.highVel})`) : 'Empty Region — Browse or drop a WAV/AIFF sample'}">${sampleHtml}</td>
            <td class="col-mode">
              <button type="button" class="btn-cell-loop" data-loop-region-id="${reg.id}" title="Click to open Interactive Waveform Loop Editor for Region #${idx + 1} (${hasException ? 'Custom Region Exception' : 'Inherited from Model Common'})">
                ${ICONS.wave} <span>${modeBadge}</span>${ovrBadgeHtml}
              </button>
            </td>
            <td class="col-num">${detuneStr}</td>
            <td class="col-num">${volumeStr}</td>
            <td class="col-num">${panStr}</td>
            <td class="col-edit">
              <button type="button" class="btn-row-play ${isCurrentPlaying ? 'is-playing' : ''}" data-play-region-id="${reg.id}" data-play-row-id="${reg.id}" data-play-zone-id="${mappedZoneId}" title="${isCurrentPlaying ? 'Stop auditioning' : `Audition Region #${idx + 1} (Loop, DAHDSR Envelopes, Volume, Pan, Detune)`}">
                ${isCurrentPlaying ? ICONS.stop : ICONS.play}
              </button>
              <button type="button" class="btn-row-edit" data-edit-region-id="${reg.id}" title="Edit Region #${idx + 1} Metadata (Sample, Keys, Vel, Loop &amp; Exceptions)">
                ${ICONS.settings}
              </button>
            </td>
          </tr>
        `;
    })
    .join('');
}
