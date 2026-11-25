// ─────────────────────────────────────────────────────────
// Neuron bank — listado de modelos de un banco `.zip`/`NeuronDB`
// ─────────────────────────────────────────────────────────

import { parseMName, type ZipCentralEntry } from '@abdsynths/shared/formats/neuron';
import { extractZipEntryCapped, indexZipArchiveCapped } from '../../../formats/ZipArchive.ts';
import { parseMapScriptCapped } from '../../../formats/ModelFormat.ts';
import { hasPkZipMagic } from './detect.ts';
import { groupZipEntriesByModel } from './groups.ts';
import type { NeuronBankModelSummary } from './types.ts';

/**
 * Lists all models contained inside a Hartmann Neuron / Neuronik `.zip` archive
 * (e.g. a `NeuronDB` pack with multiple `Models/<NNN>.model/` folders).
 */
export async function listNeuronBankModels(
  filename: string,
  buffer: ArrayBuffer
): Promise<NeuronBankModelSummary[]> {
  const bytes = new Uint8Array(buffer);
  if (!hasPkZipMagic(bytes)) return [];

  let entries: ZipCentralEntry[];
  try {
    entries = indexZipArchiveCapped(bytes);
  } catch {
    return [];
  }

  const groups = groupZipEntriesByModel(entries);
  const summaries: NeuronBankModelSummary[] = [];

  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    let modelName = `Model ${String(g.slot).padStart(3, '0')}`;
    let regionCount = 0;
    let scapeCount = 0;

    for (const e of g.entries) {
      const base = (e.path.replace(/\\/g, '/').split('/').pop() ?? e.path).toLowerCase();
      if (base === 'mname') {
        try {
          // S6.7l: extracción acotada + `MName` es un nombre (64 KB sobran).
          const raw = await extractZipEntryCapped(bytes, e);
          if (raw.byteLength > 64 * 1024) continue;
          const parsedName = parseMName(raw).trim();
          if (parsedName) modelName = parsedName;
        } catch {
          // ignore
        }
      } else if (base === 'map.script') {
        try {
          const raw = await extractZipEntryCapped(bytes, e);
          const txt = new TextDecoder('latin1').decode(raw);
          const ms = parseMapScriptCapped(txt, e.path);
          if (ms.activeZones.length > 0) regionCount = ms.activeZones.length;
        } catch {
          // ignore
        }
      } else if (base.endsWith('.scape')) {
        scapeCount++;
      } else if (base.endsWith('.nmmodel') || base.endsWith('.neuronikmodel')) {
        try {
          const raw = await extractZipEntryCapped(bytes, e);
          if (raw.byteLength > 8 * 1024 * 1024) continue;
          const json = JSON.parse(new TextDecoder().decode(raw)) as {
            name?: string;
            zoneCount?: number;
            zones?: unknown[];
          };
          if (json.name) modelName = json.name;
          if (Array.isArray(json.zones)) regionCount = json.zones.length;
          else if (typeof json.zoneCount === 'number') regionCount = json.zoneCount;
        } catch {
          // ignore
        }
      }
    }

    if (regionCount === 0 && scapeCount > 0) {
      regionCount = scapeCount;
    }

    summaries.push({
      id: g.id,
      index: i,
      slot: g.slot,
      name: modelName || filename.replace(/\.[^.]+$/, ''),
      regionCount: Math.max(1, regionCount),
      detail: `Slot #${String(g.slot).padStart(3, '0')} · ${Math.max(1, regionCount)} zone(s)`,
    });
  }

  return summaries;
}
