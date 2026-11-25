// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { midiNoteToStandardName } from '@abdsynths/shared/dsp/take';
import { getDrumMapProfile, type DrumMapMode } from '@abdsynths/shared/contracts/abdDrumMapProfiles.ts';
import type { ParsedDrumHitMap } from './types.ts';

function buildPresetFromContractMode(kitName: string, mode: DrumMapMode): ParsedDrumHitMap {
  const profile = getDrumMapProfile(mode);
  return {
    name: kitName,
    kitName,
    channel: 10,
    hits: profile.slots.map((s) => ({
      midiNote: s.note,
      name: s.name,
      ...(s.muteGroup > 0 ? { muteGroup: s.muteGroup } : {}),
    })),
    warnings: [],
  };
}

export const FACTORY_DRUM_MAP_PRESETS: Record<string, ParsedDrumHitMap> = {
  tr808_909: {
    name: 'Roland TR-808 / TR-909 Standard (16 Hits)',
    kitName: 'Roland TR-808 / TR-909 Standard (16 Hits)',
    channel: 10,
    hits: [
      { midiNote: 36, name: 'Bass Drum (Kick)', gateMs: 300, maxReleaseMs: 1800 },
      { midiNote: 37, name: 'Rimshot', gateMs: 150, maxReleaseMs: 600 },
      { midiNote: 38, name: 'Snare Drum', gateMs: 250, maxReleaseMs: 1200 },
      { midiNote: 39, name: 'Hand Clap', gateMs: 250, maxReleaseMs: 1200 },
      { midiNote: 41, name: 'Low Tom', gateMs: 300, maxReleaseMs: 1500 },
      { midiNote: 42, name: 'Closed Hi-Hat', muteGroup: 1, gateMs: 180, maxReleaseMs: 700 },
      { midiNote: 43, name: 'Low-Mid Tom', gateMs: 300, maxReleaseMs: 1500 },
      { midiNote: 44, name: 'Pedal Hi-Hat', muteGroup: 1, gateMs: 180, maxReleaseMs: 700 },
      { midiNote: 45, name: 'Mid Tom', gateMs: 300, maxReleaseMs: 1500 },
      { midiNote: 46, name: 'Open Hi-Hat', muteGroup: 1, gateMs: 400, maxReleaseMs: 2200 },
      { midiNote: 47, name: 'Hi-Mid Tom', gateMs: 300, maxReleaseMs: 1400 },
      { midiNote: 49, name: 'Crash Cymbal', gateMs: 500, maxReleaseMs: 3500 },
      { midiNote: 50, name: 'High Tom', gateMs: 280, maxReleaseMs: 1300 },
      { midiNote: 51, name: 'Ride Cymbal', gateMs: 500, maxReleaseMs: 3200 },
      { midiNote: 56, name: 'Cowbell', gateMs: 250, maxReleaseMs: 1100 },
      { midiNote: 75, name: 'Clave', gateMs: 150, maxReleaseMs: 600 },
    ],
    warnings: [],
  },
  mpc_bank_a: {
    name: 'Akai MPC Bank A (16 Pads: 36..51)',
    kitName: 'Akai MPC Bank A (16 Pads: 36..51)',
    channel: 10,
    hits: Array.from({ length: 16 }, (_, i) => ({
      midiNote: 36 + i,
      name: `Pad A${String(i + 1).padStart(2, '0')} (${midiNoteToStandardName(36 + i)})`,
    })),
    warnings: [],
  },
  elektron_8track: {
    name: 'Elektron Digitakt / Syntakt (Tracks 1..8: MIDI 0..7)',
    kitName: 'Elektron Digitakt / Syntakt (Tracks 1..8: MIDI 0..7)',
    channel: 1,
    hits: [
      { midiNote: 0, name: 'Track 1 Kick' },
      { midiNote: 1, name: 'Track 2 Snare' },
      { midiNote: 2, name: 'Track 3 Tom / Rim' },
      { midiNote: 3, name: 'Track 4 Clap' },
      { midiNote: 4, name: 'Track 5 Cowbell / Perc' },
      { midiNote: 5, name: 'Track 6 Closed Hat', muteGroup: 1 },
      { midiNote: 6, name: 'Track 7 Open Hat', muteGroup: 1 },
      { midiNote: 7, name: 'Track 8 Cymbal / FX' },
    ],
    warnings: [],
  },
  roland_gs_mc303: buildPresetFromContractMode('Roland GS / MC-303 / D-2 Extended (11..127)', 'roland_gs_mc'),
  yamaha_xg_cs2x: buildPresetFromContractMode('Yamaha XG / Motif XS / CS2x (13..100)', 'yamaha_xg_xs'),
  korg_n5_ai2: buildPresetFromContractMode('Korg N5 / X5D / AI2 Percussion (24..85)', 'korg_ai2_n5'),
};

