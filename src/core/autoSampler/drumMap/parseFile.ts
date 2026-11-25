// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

import { parseDrumMapJson } from './json.ts';
import { parseDrumMapTxt } from './txt.ts';
import { parseDrumMapYaml } from './yaml.ts';
import type { ParsedDrumHitMap } from './types.ts';

/**
 * Parses a `.txt`, `.json`, or `.yaml`/`.yml` drum hit-name map file.
 */
export function parseDrumHitMapFile(content: string, filename = 'drummap.txt'): ParsedDrumHitMap {
  const trimmed = (content ?? '').trim();
  const lowerName = filename.toLowerCase();
  if (!trimmed) {
    return {
      name: 'Empty Drum Map',
      kitName: 'Empty Drum Map',
      channel: 10,
      hits: [],
      warnings: ['El archivo está vacío.'],
    };
  }

  // 1. JSON detection (by extension or leading '{' / '[')
  if (lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return parseDrumMapJson(trimmed, filename);
    } catch (err) {
      return {
        name: filename,
        kitName: filename,
        channel: 10,
        hits: [],
        warnings: [`Error de sintaxis JSON: ${err instanceof Error ? err.message : String(err)}`],
      };
    }
  }

  // 2. YAML detection (by extension or YAML-like `notes:` / `hits:` header)
  if (
    lowerName.endsWith('.yaml') ||
    lowerName.endsWith('.yml') ||
    /^(name|kitName|channel|notes|hits)\s*:/im.test(trimmed)
  ) {
    const yamlRes = parseDrumMapYaml(trimmed, filename);
    if (yamlRes.hits.length > 0) return yamlRes;
  }

  // 3. Plain text / CSV / TSV line-by-line format
  return parseDrumMapTxt(trimmed, filename);
}

