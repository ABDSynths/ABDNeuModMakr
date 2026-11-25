// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import type { DrumMapHitEntry } from './types.ts';

export function deduplicateAndSortHits(hits: DrumMapHitEntry[]): DrumMapHitEntry[] {
  const map = new Map<number, DrumMapHitEntry>();
  for (const h of hits) {
    map.set(h.midiNote, h);
  }
  return Array.from(map.values()).sort((a, b) => a.midiNote - b.midiNote);
}

export function unquote(s: string): string {
  return s.trim().replace(/^["']|["']$/g, '').trim();
}


