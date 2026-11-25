// ─────────────────────────────────────────────────────────
// Neuron bank — agrupación de entradas ZIP por modelo
// ─────────────────────────────────────────────────────────

import type { ZipCentralEntry } from '@abdsynths/shared/formats/neuron';
import type { GroupedModelEntries } from './types.ts';

export function groupZipEntriesByModel(entries: readonly ZipCentralEntry[]): GroupedModelEntries[] {
  const valid = entries.filter((e) => {
    const norm = e.path.replace(/\\/g, '/');
    const base = norm.split('/').pop() ?? norm;
    return !norm.includes('__MACOSX/') && !base.startsWith('._') && base !== '.DS_Store';
  });

  // Check if this is a Time Capsule (single model with 5 layers)
  const isCapsule = valid.some((e) => {
    const norm = e.path.replace(/\\/g, '/');
    return (
      norm === 'manifest.json' ||
      norm.startsWith('01_raw_source/') ||
      norm.startsWith('02_legacy_original/') ||
      norm.startsWith('04_classic_enhanced/') ||
      norm.startsWith('05_extended_model/')
    );
  });
  if (isCapsule) {
    return [
      {
        id: 'capsule:0',
        slot: 0,
        prefix: '',
        entries: [...valid],
      },
    ];
  }

  // Group by `<path>/<NNN>.model/` directories if present
  const modelDirGroups = new Map<string, { slot: number; entries: ZipCentralEntry[] }>();
  for (const e of valid) {
    const norm = e.path.replace(/\\/g, '/');
    const match = /^(.*?\b(\d{3})\.model)\//i.exec(norm);
    if (match) {
      const prefix = match[1];
      const slot = parseInt(match[2], 10) || 0;
      let grp = modelDirGroups.get(prefix);
      if (!grp) {
        grp = { slot, entries: [] };
        modelDirGroups.set(prefix, grp);
      }
      grp.entries.push(e);
    }
  }

  if (modelDirGroups.size > 0) {
    return Array.from(modelDirGroups.entries())
      .map(([prefix, grp]) => ({
        id: `model:${grp.slot}:${prefix}`,
        slot: grp.slot,
        prefix,
        entries: grp.entries,
      }))
      .sort((a, b) => a.slot - b.slot || a.prefix.localeCompare(b.prefix));
  }

  // Or multiple standalone `.nmmodel` / `.neuronikmodel` files in a ZIP
  const modernEntries = valid.filter((e) => /\.(nmmodel|neuronikmodel)$/i.test(e.path));
  if (modernEntries.length > 1) {
    return modernEntries.map((e, idx) => {
      const slotMatch = /(\d{3})/.exec(e.path);
      const slot = slotMatch ? parseInt(slotMatch[1], 10) : idx;
      return {
        id: `modern:${idx}:${e.path}`,
        slot,
        prefix: e.path,
        entries: [e],
      };
    });
  }

  // Fallback: single model archive containing MName/map.script/.scape/.sphere at root
  return [
    {
      id: 'model:0:root',
      slot: 0,
      prefix: '',
      entries: [...valid],
    },
  ];
}
