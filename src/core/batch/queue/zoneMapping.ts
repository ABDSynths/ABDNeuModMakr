// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Batch Zone Coverage & Filename Mapping Helpers
// ─────────────────────────────────────────────────────────

import { parseSampleFilenameByName } from '../../sampleNaming.ts';
import { createZone } from '../../sessionFactory.ts';
import type { MidiNote, Zone } from '../../types.ts';
import type { BatchModelCandidate } from '../types.ts';

/**
 * Applies or skips outer-keybed extension (0..127) on pre-mapped zones and regions
 * depending on whether Step #1 (`coverageMidi`) is enabled in the Pipeline Checklist.
 */
export function applyCoveragePolicyToZones(
  job: BatchModelCandidate,
  inputZones: Zone[],
  extendToFullKeybed: boolean
): Zone[] {
  const cloned = inputZones.map((z) => ({ ...z })).sort((a, b) => a.lowKey - b.lowKey);
  if (!extendToFullKeybed || cloned.length === 0) {
    return cloned;
  }

  const lowestKey = cloned[0].lowKey;
  if (lowestKey > 0) {
    cloned[0].lowKey = 0 as MidiNote;
  }
  const highestKey = cloned[cloned.length - 1].highKey;
  if (highestKey < 127) {
    cloned[cloned.length - 1].highKey = 127 as MidiNote;
  }
  for (let i = 1; i < cloned.length; i++) {
    if (cloned[i].lowKey > cloned[i - 1].highKey + 1) {
      cloned[i - 1].highKey = (cloned[i].lowKey - 1) as MidiNote;
    }
  }

  if (job.extendedRegions && job.extendedRegions.length > 0) {
    const regCloned = job.extendedRegions.map((r) => ({ ...r }));
    let minReg = 127;
    let maxReg = 0;
    for (const r of regCloned) {
      if (r.lowKey < minReg) minReg = r.lowKey;
      if (r.highKey > maxReg) maxReg = r.highKey;
    }
    if (minReg > 0) {
      for (const r of regCloned) {
        if (r.lowKey === minReg) r.lowKey = 0;
      }
    }
    if (maxReg < 127) {
      for (const r of regCloned) {
        if (r.highKey === maxReg) r.highKey = 127;
      }
    }
    job.extendedRegions = regCloned;
  }

  return cloned;
}

/**
 * Maps audio files to MIDI key zones using Hartmann naming rules.
 * Stretches outer zones to 0..127 only when `extendToFullKeybed` is true (or for single-sample chromatic models).
 */
export function buildZonesFromFiles(
  files: { name: string; buffer: ArrayBuffer }[],
  extendToFullKeybed = false,
  isDrumJob = false
): Zone[] {
  const parsed = files.map((f, idx) => {
    const p = parseSampleFilenameByName(f.name.replace(/\.[^.]+$/, ''));
    const fallbackNote = isDrumJob ? Math.min(127, 36 + idx) : 60;
    return {
      file: f,
      rootKey: (p.rootKey >= 0 ? p.rootKey : fallbackNote) as MidiNote,
    };
  });

  parsed.sort((a, b) => a.rootKey - b.rootKey);
  const zones: Zone[] = [];

  if (isDrumJob && !extendToFullKeybed) {
    for (const cur of parsed) {
      zones.push(createZone(cur.rootKey, cur.rootKey, cur.rootKey, cur.file.name));
    }
    return zones;
  }

  const forceFullSpan = extendToFullKeybed || parsed.length === 1;

  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    const prev = i > 0 ? parsed[i - 1] : null;
    const next = i < parsed.length - 1 ? parsed[i + 1] : null;

    const lowKey = prev
      ? Math.floor((prev.rootKey + cur.rootKey) / 2) + 1
      : forceFullSpan
        ? 0
        : cur.rootKey;
    const highKey = next
      ? Math.floor((cur.rootKey + next.rootKey) / 2)
      : forceFullSpan
        ? 127
        : cur.rootKey;

    zones.push(
      createZone(
        Math.min(127, Math.max(0, lowKey)) as MidiNote,
        cur.rootKey,
        Math.min(127, Math.max(0, highKey)) as MidiNote,
        cur.file.name
      )
    );
  }

  return zones;
}
