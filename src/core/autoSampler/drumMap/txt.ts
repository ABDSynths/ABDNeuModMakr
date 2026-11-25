// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { deduplicateAndSortHits } from './hits.ts';
import { resolveMidiNoteToken } from './noteTokens.ts';
import type { DrumMapHitEntry, ParsedDrumHitMap } from './types.ts';

export function parseDrumMapTxt(txt: string, filename: string): ParsedDrumHitMap {
  const lines = txt.split(/\r?\n/);
  const hits: DrumMapHitEntry[] = [];
  const warnings: string[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const clean = lines[idx].replace(/#.*$/, '').trim();
    if (!clean) continue;

    // Split by ':', '=', ',', or tab
    const parts = clean
      .split(/\s*[:=,\t]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 2) {
      // Also allow whitespace separation if first token is a valid note ("36 Kick Sub")
      const wsMatch = clean.match(/^([A-Ga-g][#bB]?-?\d+|\d{1,3})\s+(.+)$/);
      if (wsMatch) {
        const note = resolveMidiNoteToken(wsMatch[1]);
        if (note !== null) {
          hits.push({ midiNote: note, name: wsMatch[2].trim() });
          continue;
        }
      }
      warnings.push(`Línea ${idx + 1} ignorada: "${clean}"`);
      continue;
    }

    const note = resolveMidiNoteToken(parts[0]);
    const name = parts[1];
    if (note === null || !name) {
      warnings.push(`Línea ${idx + 1}: nota inválida "${parts[0]}"`);
      continue;
    }

    const hit: DrumMapHitEntry = { midiNote: note, name };
    for (let p = 2; p < parts.length; p++) {
      const opt = parts[p];
      if (/^\d+$/.test(opt)) {
        hit.muteGroup = Math.max(1, Math.min(32, parseInt(opt, 10)));
        continue;
      }
      const chokeMatch = opt.match(/^(?:choke|mute|mutegroup)\s*=?\s*(\d+)$/i);
      if (chokeMatch) {
        hit.muteGroup = Math.max(1, Math.min(32, parseInt(chokeMatch[1], 10)));
      }
      const gateMatch = opt.match(/^gate\s*=?\s*(\d+)$/i);
      if (gateMatch) {
        hit.gateMs = Math.max(20, parseInt(gateMatch[1], 10));
      }
      const relMatch = opt.match(/^release\s*=?\s*(\d+)$/i);
      if (relMatch) {
        hit.maxReleaseMs = Math.max(50, parseInt(relMatch[1], 10));
      }
    }
    hits.push(hit);
  }

  const resolvedName = filename.replace(/\.[^.]+$/, '');
  return {
    name: resolvedName,
    kitName: resolvedName,
    channel: 10,
    hits: deduplicateAndSortHits(hits),
    warnings,
  };
}

