// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Zone Inspector Table Formatting & GM Drum Options Helpers
// ─────────────────────────────────────────────────────────

import { listGmDrumEntries } from '../../../core/gmDrumMap.ts';
import { basename } from '../../../core/pathUtils.ts';
import type { ExtendedRegion, Zone } from '../../../core/types.ts';
import { escHtml } from '../../escape.ts';
import { midiToNoteName } from '../../ZoneRibbon.ts';
import type { GmDrumOptionItem } from './types.ts';

export function basenameOf(samplePath: string | null | undefined): string {
  return basename(samplePath);
}

export function formatRegionModeBadge(reg: ExtendedRegion): string {
  const loopLabel =
    reg.loopMode === 'loop_continuous'
      ? 'Loop'
      : reg.loopMode === 'loop_sustain'
        ? 'Sustain'
        : reg.loopMode === 'one_shot'
          ? 'One-Shot'
          : 'No Loop';
  const keytrackTag =
    reg.pitchKeytrack !== undefined && reg.pitchKeytrack !== 100
      ? ` • Key ${reg.pitchKeytrack}%`
      : '';
  const trigTag =
    reg.trigger && reg.trigger !== 'attack'
      ? ` • ${reg.trigger.charAt(0).toUpperCase() + reg.trigger.slice(1)}`
      : '';
  const rrTag =
    reg.seqLength && reg.seqLength > 1
      ? ` • RR ${reg.seqPosition ?? 1}/${reg.seqLength}`
      : '';
  const muteTag =
    reg.muteGroup && reg.muteGroup > 0
      ? ` • Mute ${reg.muteGroup}`
      : '';
  const ksTag =
    reg.keyswitchNote !== undefined
      ? ` • KS ${midiToNoteName(reg.keyswitchNote)}`
      : '';
  const rtTag =
    reg.rtDecayDbPerSec && reg.rtDecayDbPerSec > 0
      ? ` • RT -${reg.rtDecayDbPerSec}dB/s`
      : '';
  return `${loopLabel}${keytrackTag}${trigTag}${rrTag}${muteTag}${ksTag}${rtTag}`;
}

export function findZoneIdForRegion(
  allZones: Zone[],
  currentZone: Zone | null,
  reg: ExtendedRegion
): string {
  const zMatch =
    allZones.find(
      (z) =>
        (z.sampleLow === reg.sampleName || z.sampleHigh === reg.sampleName) &&
        z.lowKey <= reg.highKey &&
        z.highKey >= reg.lowKey
    ) ??
    allZones.find(
      (z) => z.lowKey <= reg.highKey && z.highKey >= reg.lowKey
    ) ??
    currentZone;
  return zMatch?.id ?? '';
}

export function renderGmDrumOptions(
  currentKey: number,
  currentId: string,
  items: GmDrumOptionItem[]
): string {
  const assignedMap = new Map<number, number[]>();
  for (const item of items) {
    if (item.id === currentId) continue;
    const list = assignedMap.get(item.rootKey) ?? [];
    list.push(item.index);
    assignedMap.set(item.rootKey, list);
  }

  const entries = listGmDrumEntries();
  const isCurrentKnown = entries.some((e) => e.note === currentKey);

  let html = '';
  if (!isCurrentKnown) {
    html += `<option value="${currentKey}" class="opt-current" selected>Custom / Non-GM (${currentKey} ${midiToNoteName(currentKey)}) [Current]</option>`;
  }

  for (const entry of entries) {
    const isCurrent = entry.note === currentKey;
    const others = assignedMap.get(entry.note);
    if (isCurrent) {
      html += `<option value="${entry.note}" class="opt-current" selected>${escHtml(entry.label)} [Current]</option>`;
    } else if (others && others.length > 0) {
      html += `<option value="${entry.note}" class="opt-assigned">${escHtml(entry.label)} [In Use: #${others.join(', #')}]</option>`;
    } else {
      html += `<option value="${entry.note}" class="opt-available">${escHtml(entry.label)}</option>`;
    }
  }
  return html;
}
