// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

export interface DrumMapHitEntry {
  midiNote: number; // 0..127
  name: string;
  muteGroup?: number; // 1..32 (choke group, e.g. closed/open hi-hat)
  gateMs?: number;
  maxReleaseMs?: number;
  velocities?: number[];
}

export interface ParsedDrumHitMap {
  name: string;
  kitName: string;
  channel: number;
  defaultVelocities?: number[];
  hits: DrumMapHitEntry[];
  warnings: string[];
}

