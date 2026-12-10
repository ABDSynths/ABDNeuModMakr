// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Canonical .abdbank Byte Validator
// ─────────────────────────────────────────────────────────

import { parseZipArchiveCapped } from '../../formats/ZipArchive.ts';
import {
  ABD_STRUCTURED_ROMPLER_CONTRACT_VERSION,
  ABD_STRUCTURED_ROMPLER_FORMAT_ID,
  type AbdStructuredRomplerBank,
  type AbdbankValidationResult,
} from './types.ts';

function checkZipSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export async function validateAbdbankBytes(bytes: Uint8Array): Promise<AbdbankValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!checkZipSignature(bytes)) {
    return {
      ok: false,
      errors: ['Invalid file signature: expected PKZIP header (PK\x03\x04)'],
      warnings,
      stats: { wavePoolCount: 0, tonesCount: 0, drumKitsCount: 0, manifestBytes: 0, totalZipBytes: bytes.byteLength },
    };
  }

  let entries;
  try {
    entries = await parseZipArchiveCapped(bytes);
  } catch (err) {
    return {
      ok: false,
      errors: [`Corrupted or out-of-bounds ZIP container: ${(err as Error).message}`],
      warnings,
      stats: { wavePoolCount: 0, tonesCount: 0, drumKitsCount: 0, manifestBytes: 0, totalZipBytes: bytes.byteLength },
    };
  }

  if (entries.length === 0) {
    errors.push('Archive is empty');
    return {
      ok: false,
      errors,
      warnings,
      stats: { wavePoolCount: 0, tonesCount: 0, drumKitsCount: 0, manifestBytes: 0, totalZipBytes: bytes.byteLength },
    };
  }

  // Contract check: manifest.json MUST be the very first entry
  const firstEntry = entries[0];
  if (firstEntry.path !== 'manifest.json') {
    errors.push(`First entry must be 'manifest.json', found '${firstEntry.path}'`);
  }

  const manifestEntry = entries.find((e) => e.path === 'manifest.json');
  if (!manifestEntry) {
    errors.push("Missing 'manifest.json' entry in archive");
    return {
      ok: false,
      errors,
      warnings,
      stats: { wavePoolCount: 0, tonesCount: 0, drumKitsCount: 0, manifestBytes: 0, totalZipBytes: bytes.byteLength },
    };
  }

  let manifest: AbdStructuredRomplerBank;
  try {
    const rawStr = new TextDecoder('utf-8').decode(manifestEntry.data);
    manifest = JSON.parse(rawStr) as AbdStructuredRomplerBank;
  } catch (err) {
    errors.push(`Invalid JSON in manifest.json: ${(err as Error).message}`);
    return {
      ok: false,
      errors,
      warnings,
      stats: { wavePoolCount: 0, tonesCount: 0, drumKitsCount: manifestEntry.data.byteLength, manifestBytes: manifestEntry.data.byteLength, totalZipBytes: bytes.byteLength },
    };
  }

  if (manifest.schemaVersion !== ABD_STRUCTURED_ROMPLER_CONTRACT_VERSION) {
    errors.push(`Unsupported schemaVersion '${manifest.schemaVersion}' (expected '${ABD_STRUCTURED_ROMPLER_CONTRACT_VERSION}')`);
  }
  if (manifest.formatId !== ABD_STRUCTURED_ROMPLER_FORMAT_ID) {
    errors.push(`Unsupported formatId '${manifest.formatId}' (expected '${ABD_STRUCTURED_ROMPLER_FORMAT_ID}')`);
  }
  if (!manifest.bankName || typeof manifest.bankName !== 'string') {
    errors.push('Missing or invalid bankName');
  } else if (manifest.bankName.includes('_')) {
    errors.push(`Bank name '${manifest.bankName}' must not contain underscores`);
  }

  if (!Array.isArray(manifest.wavePool)) {
    errors.push('Missing wavePool array');
  }

  const wavePool = Array.isArray(manifest.wavePool) ? manifest.wavePool : [];
  const waveIds = new Set<string>();
  const entryPathSet = new Set(entries.map((e) => e.path));

  for (const wave of wavePool) {
    if (!wave.id || !wave.id.startsWith('w_')) {
      errors.push(`Invalid wave id '${wave.id}': must begin with 'w_'`);
    }
    waveIds.add(wave.id);
    if (wave.assetUriLeft && !entryPathSet.has(wave.assetUriLeft)) {
      errors.push(`Sample asset '${wave.assetUriLeft}' referenced by wave '${wave.id}' not found in archive`);
    }
    if (wave.assetUriRight && !entryPathSet.has(wave.assetUriRight)) {
      errors.push(`Sample asset '${wave.assetUriRight}' referenced by wave '${wave.id}' not found in archive`);
    }
  }

  const tones = Array.isArray(manifest.tones) ? manifest.tones : [];
  for (const tone of tones) {
    for (const partial of tone.partials) {
      if (partial.waveId && !waveIds.has(partial.waveId)) {
        errors.push(`Tone '${tone.id}' partial references unknown waveId '${partial.waveId}'`);
      }
    }
  }

  const drumKits = Array.isArray(manifest.drumKits) ? manifest.drumKits : [];
  for (const kit of drumKits) {
    for (const slot of kit.slots) {
      if (slot.toneId && !waveIds.has(slot.toneId)) {
        errors.push(`DrumKit '${kit.id}' slot ${slot.midiNote} references unknown toneId/waveId '${slot.toneId}'`);
      }
    }
    if (kit.defaultSequence && !Array.isArray(kit.defaultSequence.notes)) {
      errors.push(`DrumKit '${kit.id}' defaultSequence.notes must be an array`);
    }
  }

  if (tones.length === 0 && drumKits.length === 0) {
    warnings.push('Soundbank defines neither tones nor drumKits');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      wavePoolCount: wavePool.length,
      tonesCount: tones.length,
      drumKitsCount: drumKits.length,
      manifestBytes: manifestEntry.data.byteLength,
      totalZipBytes: bytes.byteLength,
    },
  };
}
