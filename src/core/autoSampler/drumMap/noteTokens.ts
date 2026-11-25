// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

export const NOTE_TOKEN_REGEX = /^([A-Ga-g][#bB]?-?\d+|\d{1,3})$/;

const PITCH_CLASS_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
};

function parseNoteNameToMidi(str: string): number | null {
  const m = str.trim().match(/^([A-Ga-g][#bB]?)(-?\d+)$/);
  if (!m) return null;
  const pc = PITCH_CLASS_OFFSETS[m[1].toUpperCase()];
  if (pc === undefined) return null;
  const oct = parseInt(m[2], 10);
  const midi = (oct + 1) * 12 + pc;
  return midi >= 0 && midi <= 127 ? midi : null;
}

/** Resolves either a numeric string ("36") or a note name ("C1", "F#2") to 0..127. */
export function resolveMidiNoteToken(token: string | number): number | null {
  if (typeof token === 'number' && Number.isFinite(token)) {
    const n = Math.round(token);
    return n >= 0 && n <= 127 ? n : null;
  }
  const clean = String(token ?? '').trim();
  if (!clean) return null;
  if (/^\d{1,3}$/.test(clean)) {
    const n = parseInt(clean, 10);
    return n >= 0 && n <= 127 ? n : null;
  }
  return parseNoteNameToMidi(clean);
}

