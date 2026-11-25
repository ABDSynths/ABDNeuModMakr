// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { deduplicateAndSortHits } from './hits.ts';
import { resolveMidiNoteToken } from './noteTokens.ts';
import type { DrumMapHitEntry, ParsedDrumHitMap } from './types.ts';

export function parseDrumMapJson(jsonText: string, filename: string): ParsedDrumHitMap {
  const raw = JSON.parse(jsonText);
  const warnings: string[] = [];
  const hits: DrumMapHitEntry[] = [];

  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.hits) ? raw.hits : [];
  if (list.length > 0) {
    for (const item of list) {
      const note = resolveMidiNoteToken(item?.note ?? item?.midiNote ?? item?.key);
      const name = String(item?.name ?? item?.label ?? '').trim();
      if (note === null || !name) {
        warnings.push(`Entrada JSON ignorada por nota o nombre inválido: ${JSON.stringify(item)}`);
        continue;
      }
      hits.push({
        midiNote: note,
        name,
        ...(Number.isFinite(item?.muteGroup ?? item?.choke)
          ? { muteGroup: Math.max(1, Math.min(32, Math.round(item.muteGroup ?? item.choke))) }
          : {}),
        ...(Number.isFinite(item?.gateMs) ? { gateMs: Math.max(20, Math.round(item.gateMs)) } : {}),
        ...(Number.isFinite(item?.maxReleaseMs)
          ? { maxReleaseMs: Math.max(50, Math.round(item.maxReleaseMs)) }
          : {}),
        ...(Array.isArray(item?.velocities)
          ? {
              velocities: item.velocities
                .map((v: unknown) => Math.max(1, Math.min(127, Math.round(Number(v)))))
                .filter((v: number) => Number.isFinite(v)),
            }
          : {}),
      });
    }
  } else if (raw && typeof raw === 'object') {
    const dict = raw.notes && typeof raw.notes === 'object' ? raw.notes : raw;
    for (const [k, v] of Object.entries(dict)) {
      if (k === 'name' || k === 'kitName' || k === 'channel' || k === 'defaultVelocities') continue;
      const note = resolveMidiNoteToken(k);
      if (note === null) continue;
      if (typeof v === 'string' && v.trim()) {
        hits.push({ midiNote: note, name: v.trim() });
      } else if (v && typeof v === 'object') {
        const obj = v as Record<string, unknown>;
        const name = String(obj.name ?? obj.label ?? '').trim();
        if (name) {
          hits.push({
            midiNote: note,
            name,
            ...(Number.isFinite(Number(obj.muteGroup ?? obj.choke))
              ? { muteGroup: Math.max(1, Math.min(32, Math.round(Number(obj.muteGroup ?? obj.choke)))) }
              : {}),
          });
        }
      }
    }
  }

  const resolvedName = String(raw?.kitName || raw?.name || filename.replace(/\.[^.]+$/, ''));
  return {
    name: resolvedName,
    kitName: resolvedName,
    channel: Math.max(1, Math.min(16, Math.round(Number(raw?.channel) || 10))),
    ...(Array.isArray(raw?.defaultVelocities)
      ? {
          defaultVelocities: raw.defaultVelocities
            .map((v: unknown) => Math.max(1, Math.min(127, Math.round(Number(v)))))
            .filter((v: number) => Number.isFinite(v)),
        }
      : {}),
    hits: deduplicateAndSortHits(hits),
    warnings,
  };
}

