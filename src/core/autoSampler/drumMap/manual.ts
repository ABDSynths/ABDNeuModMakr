// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { deduplicateAndSortHits } from './hits.ts';
import { NOTE_TOKEN_REGEX, resolveMidiNoteToken } from './noteTokens.ts';
import type { DrumMapHitEntry, ParsedDrumHitMap } from './types.ts';

/**
 * Deterministic Regex extractor that mines raw copy-pasted text from a PDF
 * manual (e.g. "36 Bass Drum 1 | 38 Acoustic Snare | 42 Closed Hi-Hat")
 * and automatically pairs Closed/Open Hi-Hat into `muteGroup = 1`.
 */
export function extractDrumMapFromManualTextDeterministic(
  rawManualText: string,
  customKitName = 'Manual Extracted Drum Map'
): ParsedDrumHitMap {
  const hits: DrumMapHitEntry[] = [];
  const lines = (rawManualText ?? '').split(/\r?\n|;|\|/);

  for (const seg of lines) {
    const clean = seg.trim();
    if (!clean) continue;
    // Match patterns like "Note 36 (C1) - Bass Drum" or "36: Kick" or "C#1 Rimshot"
    const m = clean.match(
      /(?:note\s*)?(\d{2,3}|[A-G][#b]?-?\d)\s*(?:\([A-G][#b]?-?\d\)|\(\d{2,3}\))?\s*[-:=–—\s]+\s*([A-Za-z0-9][A-Za-z0-9\s/_()-]{1,36})/i
    );
    if (!m) continue;
    const note = resolveMidiNoteToken(m[1]);
    const name = m[2].trim();
    if (note === null || !name || NOTE_TOKEN_REGEX.test(name)) continue;

    const isHiHat = /\b(hi[-\s]?hat|closed\s*hat|open\s*hat|pedal\s*hat|\bch\b|\boh\b)\b/i.test(name);
    hits.push({
      midiNote: note,
      name,
      ...(isHiHat ? { muteGroup: 1 } : {}),
    });
  }

  return {
    name: customKitName,
    kitName: customKitName,
    channel: 10,
    hits: deduplicateAndSortHits(hits),
    warnings:
      hits.length === 0
        ? ['No se detectaron pares (Nota MIDI + Nombre) en el texto pegado.']
        : [],
  };
}

