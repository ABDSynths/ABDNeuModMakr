// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { deduplicateAndSortHits, unquote } from './hits.ts';
import { resolveMidiNoteToken } from './noteTokens.ts';
import type { DrumMapHitEntry, ParsedDrumHitMap } from './types.ts';

export function parseDrumMapYaml(yamlText: string, filename: string): ParsedDrumHitMap {
  const lines = yamlText.split(/\r?\n/);
  let mapName = filename.replace(/\.[^.]+$/, '');
  let channel = 10;
  const hits: DrumMapHitEntry[] = [];
  const warnings: string[] = [];

  let currentHit: DrumMapHitEntry | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].replace(/#.*$/, '').trimEnd();
    if (!rawLine.trim()) continue;
    const trimmed = rawLine.trim();

    const nameMatch = trimmed.match(/^(?:name|kitName)\s*:\s*(.+)$/i);
    if (nameMatch && !rawLine.startsWith('  ') && currentHit === null) {
      mapName = unquote(nameMatch[1]);
      continue;
    }
    const chMatch = trimmed.match(/^channel\s*:\s*(\d+)$/i);
    if (chMatch) {
      channel = Math.max(1, Math.min(16, parseInt(chMatch[1], 10)));
      continue;
    }
    if (/^(notes|hits)\s*:\s*$/i.test(trimmed)) {
      continue;
    }

    // Sub-property of an indented YAML note object (`name: Closed Hat`, `muteGroup: 1`)
    if (currentHit && /^\s{2,}/.test(rawLine) && !trimmed.startsWith('-')) {
      const kv = trimmed.match(/^([a-zA-Z_]+)\s*:\s*(.+)$/);
      if (kv) {
        const key = kv[1].toLowerCase();
        const val = unquote(kv[2]);
        if (key === 'name' || key === 'label') currentHit.name = val;
        else if (key === 'mutegroup' || key === 'choke') {
          const mg = parseInt(val, 10);
          if (Number.isFinite(mg)) currentHit.muteGroup = Math.max(1, Math.min(32, mg));
        } else if (key === 'gatems') {
          const g = parseInt(val, 10);
          if (Number.isFinite(g)) currentHit.gateMs = Math.max(20, g);
        } else if (key === 'maxreleasems') {
          const r = parseInt(val, 10);
          if (Number.isFinite(r)) currentHit.maxReleaseMs = Math.max(50, r);
        }
        continue;
      }
    }

    // List item `- note: 36` or dictionary entry `36: Kick` or `36:`
    const listNoteMatch = trimmed.match(/^-\s*(?:note|midiNote)\s*:\s*(.+)$/i);
    if (listNoteMatch) {
      const note = resolveMidiNoteToken(unquote(listNoteMatch[1]));
      if (note !== null) {
        currentHit = { midiNote: note, name: `Hit ${note}` };
        hits.push(currentHit);
        continue;
      }
    }

    const dictMatch = trimmed.match(/^-?\s*["']?([A-Ga-g][#bB]?-?\d+|\d{1,3})["']?\s*:\s*(.*)$/);
    if (dictMatch) {
      const note = resolveMidiNoteToken(dictMatch[1]);
      const rest = unquote(dictMatch[2]);
      if (note !== null) {
        const entry: DrumMapHitEntry = { midiNote: note, name: rest || `Hit ${note}` };
        hits.push(entry);
        currentHit = rest ? null : entry;
        continue;
      }
    }
  }

  return {
    name: mapName,
    kitName: mapName,
    channel,
    hits: deduplicateAndSortHits(hits),
    warnings,
  };
}

